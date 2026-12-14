import io
import os
import re
import shutil
import sys
import uuid
import time
import zipfile
import asyncio
import threading
import base64
import secrets
from typing import Dict, Any, List, Optional, Union
from concurrent.futures import ThreadPoolExecutor

import fitz
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks
from fastapi.responses import HTMLResponse, FileResponse, StreamingResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from starlette.middleware.base import BaseHTTPMiddleware

# Add current directory to path
CURRENT_DIR = (
    os.path.dirname(sys.executable)
    if getattr(sys, "frozen", False)
    else os.path.dirname(os.path.abspath(__file__))
)
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from core.extractor import CKLGradeExtractor, COLUMNS, GRADE_COLS
from core.export import export_to_csv, export_to_excel
from core.fb_fetcher import fetch_images_from_urls, ALLOWED_IMAGE_EXTS

app = FastAPI(title="Bac ii filter by SAK", version="1.0.0")

# Setup directories
STATIC_DIR = os.path.join(CURRENT_DIR, "static")
EXPORTS_DIR = os.path.join(CURRENT_DIR, "exports")
UPLOADS_DIR = os.path.join(CURRENT_DIR, "uploads")
BATCHES_DIR = os.path.join(UPLOADS_DIR, "batches")
os.makedirs(STATIC_DIR, exist_ok=True)
os.makedirs(EXPORTS_DIR, exist_ok=True)
os.makedirs(UPLOADS_DIR, exist_ok=True)
os.makedirs(BATCHES_DIR, exist_ok=True)

MAX_UPLOAD_BYTES = 80 * 1024 * 1024
MAX_ZIP_UPLOAD_BYTES = 300 * 1024 * 1024


class ShareAuthMiddleware(BaseHTTPMiddleware):
    """Optional HTTP Basic Auth when APP_PASSWORD is set (used for friend sharing)."""

    async def dispatch(self, request, call_next):
        password = os.environ.get("APP_PASSWORD", "")
        if not password:
            return await call_next(request)
        expected_user = os.environ.get("APP_USER", "friend")
        header = request.headers.get("authorization", "")
        ok = False
        if header.lower().startswith("basic "):
            try:
                decoded = base64.b64decode(header.split(" ", 1)[1]).decode("utf-8")
                user, _, pwd = decoded.partition(":")
                ok = secrets.compare_digest(user, expected_user) and secrets.compare_digest(pwd, password)
            except Exception:
                ok = False
        if not ok:
            return Response(
                content="Login required",
                status_code=401,
                headers={"WWW-Authenticate": 'Basic realm="Bac ii filter"'},
            )
        return await call_next(request)


app.add_middleware(ShareAuthMiddleware)

# Mount static files
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# Thread pool for CPU-bound OCR operations
executor = ThreadPoolExecutor(max_workers=2)

# Global Job Registry
class ExtractionJob:
    def __init__(
        self,
        job_id: str,
        pdf_path: Optional[str],
        search_text: str,
        pages: List[int],
        zoom: float,
        image_paths: Optional[List[str]] = None,
    ):
        self.job_id = job_id
        self.pdf_path = pdf_path
        self.image_paths = image_paths or []
        self.search_text = search_text
        self.pages = pages
        self.zoom = zoom
        self.status = "pending" # pending, running, completed, cancelled, error
        self.progress: Dict[str, Any] = {
            "current": 0,
            "total": len(pages),
            "page_number": 0,
            "percent": 0.0,
            "total_found": 0,
        }
        self.results: List[Dict[str, Any]] = []
        self.logs: List[str] = []
        self.error: Optional[str] = None
        self.start_time: float = 0.0
        self.end_time: float = 0.0
        self.extractor: Optional[CKLGradeExtractor] = None
        self.event_queue: asyncio.Queue = asyncio.Queue()
        self.loop: Optional[asyncio.AbstractEventLoop] = None

    def add_log(self, msg: str):
        timestamp = time.strftime("%H:%M:%S")
        log_line = f"[{timestamp}] {msg}"
        self.logs.append(log_line)
        if self.loop and not self.loop.is_closed():
            self.loop.call_soon_threadsafe(
                self.event_queue.put_nowait,
                {"type": "log", "data": log_line}
            )

    def push_progress(self, progress_data: Dict[str, Any]):
        self.progress = progress_data
        if self.loop and not self.loop.is_closed():
            self.loop.call_soon_threadsafe(
                self.event_queue.put_nowait,
                {"type": "progress", "data": progress_data}
            )

    def push_row(self, row_data: Dict[str, Any]):
        self.results.append(row_data)
        if self.loop and not self.loop.is_closed():
            self.loop.call_soon_threadsafe(
                self.event_queue.put_nowait,
                {"type": "row", "data": row_data}
            )

    def finish(self, status: str = "completed", error: Optional[str] = None):
        self.status = status
        self.error = error
        self.end_time = time.time()
        elapsed = round(self.end_time - self.start_time, 1)
        done_payload = {
            "status": self.status,
            "total_found": len(self.results),
            "elapsed_seconds": elapsed,
            "error": self.error,
        }
        if self.loop and not self.loop.is_closed():
            self.loop.call_soon_threadsafe(
                self.event_queue.put_nowait,
                {"type": "done", "data": done_payload}
            )


JOBS: Dict[str, ExtractionJob] = {}


# ============================================================
# API ENDPOINTS
# ============================================================
@app.get("/", response_class=HTMLResponse)
async def serve_index():
    index_path = os.path.join(STATIC_DIR, "index.html")
    if os.path.exists(index_path):
        with open(index_path, "r", encoding="utf-8") as f:
            return f.read()
    return "<h1>CKL Grade Extractor Web App is initializing... Please refresh shortly.</h1>"


@app.get("/api/info")
async def get_system_info():
    """Returns workspace documents and system status."""
    # Find all PDFs in workspace and uploads
    pdf_files = []
    seen_names = set()
    for root in [CURRENT_DIR, UPLOADS_DIR]:
        if os.path.exists(root):
            for f in os.listdir(root):
                if f.lower().endswith(".pdf") and f not in seen_names:
                    full_path = os.path.join(root, f)
                    seen_names.add(f)
                    try:
                        doc = fitz.open(full_path)
                        pages = len(doc)
                        doc.close()
                        pdf_files.append({
                            "name": f,
                            "path": f,
                            "pages": pages,
                            "size_bytes": os.path.getsize(full_path),
                            "is_default": f == "document.pdf",
                        })
                    except Exception:
                        pass

    # Tesseract status
    tess_installed = True
    try:
        import pytesseract
        langs = pytesseract.get_languages()
    except Exception:
        langs = []
        tess_installed = False

    return {
        "pdf_files": pdf_files,
        "default_search": "ចំការលើ",
        "tesseract_installed": tess_installed,
        "available_languages": langs,
        "zoom_default": 2.5,
    }


def _allowed_pdf_dirs() -> List[str]:
    return [os.path.realpath(UPLOADS_DIR), os.path.realpath(CURRENT_DIR)]


def resolve_pdf_path(ref: str) -> str:
    """Only open PDFs that live directly in the project folder or uploads/."""
    name = os.path.basename((ref or "").replace("\\", "/"))
    if not name or not name.lower().endswith(".pdf") or name in {".", ".."}:
        raise HTTPException(status_code=400, detail="Invalid PDF name.")
    for folder in _allowed_pdf_dirs():
        candidate = os.path.realpath(os.path.join(folder, name))
        if os.path.dirname(candidate) != folder:
            continue
        if os.path.isfile(candidate):
            return candidate
    raise HTTPException(status_code=404, detail="PDF file not found.")


@app.post("/api/upload")
async def upload_pdf(file: UploadFile = File(...)):
    """Upload a new PDF to the uploads folder."""
    original = os.path.basename((file.filename or "upload.pdf").replace("\\", "/"))
    if not original.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    file_path = os.path.join(UPLOADS_DIR, original)
    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="PDF is too large (max 80 MB).")
    with open(file_path, "wb") as f:
        f.write(content)

    doc = fitz.open(file_path)
    pages = len(doc)
    doc.close()

    return {
        "name": original,
        "path": original,
        "pages": pages,
        "size_bytes": len(content),
    }


class ProcessRequest(BaseModel):
    pdf_path: Optional[str] = None
    image_batch_id: Optional[str] = None
    search_text: Optional[str] = "ចំការលើ"
    page_mode: str = "all" # all, single, range, custom
    page_range: Optional[str] = ""
    zoom: Optional[float] = 2.5


class FetchFacebookRequest(BaseModel):
    urls: Union[str, List[str]]
    batch_id: Optional[str] = None


def resolve_batch_dir(batch_id: str, create: bool = False) -> str:
    clean_id = (batch_id or "").strip()
    if not clean_id or not re.fullmatch(r"[a-zA-Z0-9_-]{4,64}", clean_id):
        raise HTTPException(status_code=400, detail="Invalid batch ID.")
    root = os.path.realpath(BATCHES_DIR)
    candidate = os.path.realpath(os.path.join(root, clean_id))
    if os.path.dirname(candidate) != root:
        raise HTTPException(status_code=400, detail="Invalid batch path.")
    if create:
        os.makedirs(candidate, exist_ok=True)
    elif not os.path.isdir(candidate):
        raise HTTPException(status_code=404, detail="Image batch not found.")
    return candidate


def list_batch_images(batch_dir: str, batch_id: str) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    if not os.path.isdir(batch_dir):
        return items
    for fname in sorted(os.listdir(batch_dir)):
        ext = os.path.splitext(fname)[1].lower()
        if ext in ALLOWED_IMAGE_EXTS:
            full = os.path.join(batch_dir, fname)
            if os.path.isfile(full):
                items.append({
                    "name": fname,
                    "size_bytes": os.path.getsize(full),
                    "preview_url": f"/api/batches/{batch_id}/images/{fname}",
                })
    return items


@app.post("/api/upload-images")
async def upload_images(
    files: List[UploadFile] = File(...),
    batch_id: Optional[str] = Form(None),
):
    """Upload one or more result images (or a .zip of images) into a batch."""
    bid = batch_id.strip() if batch_id and batch_id.strip() else str(uuid.uuid4())[:10]
    batch_dir = resolve_batch_dir(bid, create=True)
    existing = list_batch_images(batch_dir, bid)
    next_idx = len(existing) + 1
    added = 0

    for uf in files:
        orig_name = os.path.basename((uf.filename or "image.png").replace("\\", "/"))
        ext = os.path.splitext(orig_name)[1].lower()
        content = await uf.read()
        if not content:
            continue
        limit = MAX_ZIP_UPLOAD_BYTES if ext == ".zip" else MAX_UPLOAD_BYTES
        if len(content) > limit:
            raise HTTPException(status_code=413, detail=f"File {orig_name} is too large (max {limit // (1024 * 1024)} MB).")

        if ext == ".zip":
            try:
                with zipfile.ZipFile(io.BytesIO(content)) as zf:
                    for member in sorted(zf.namelist()):
                        if member.endswith("/"):
                            continue
                        member_ext = os.path.splitext(member)[1].lower()
                        if member_ext not in ALLOWED_IMAGE_EXTS:
                            continue
                        data = zf.read(member)
                        if not data:
                            continue
                        out_name = f"img_{next_idx:03d}{member_ext}"
                        with open(os.path.join(batch_dir, out_name), "wb") as out_f:
                            out_f.write(data)
                        next_idx += 1
                        added += 1
            except zipfile.BadZipFile:
                raise HTTPException(status_code=400, detail=f"Invalid ZIP file: {orig_name}")
        elif ext in ALLOWED_IMAGE_EXTS:
            out_name = f"img_{next_idx:03d}{ext}"
            with open(os.path.join(batch_dir, out_name), "wb") as out_f:
                out_f.write(content)
            next_idx += 1
            added += 1
        else:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: {orig_name}. Allowed: PNG, JPG, WEBP, BMP, TIFF, ZIP.",
            )

    if added == 0:
        raise HTTPException(status_code=400, detail="No valid image files found in upload.")

    images = list_batch_images(batch_dir, bid)
    return {
        "batch_id": bid,
        "added": added,
        "count": len(images),
        "images": images,
    }


@app.post("/api/fetch-fb")
async def fetch_facebook_images(req: FetchFacebookRequest):
    """Fetch public result images from Facebook post/photo URLs or direct image URLs."""
    if isinstance(req.urls, str):
        url_list = [u.strip() for u in re.split(r"[\r\n]+", req.urls) if u.strip()]
    else:
        url_list = [u.strip() for u in req.urls if u and u.strip()]

    if not url_list:
        raise HTTPException(status_code=400, detail="Please provide at least one URL.")

    bid = req.batch_id.strip() if req.batch_id and req.batch_id.strip() else str(uuid.uuid4())[:10]
    batch_dir = resolve_batch_dir(bid, create=True)

    loop = asyncio.get_event_loop()
    fetch_res = await loop.run_in_executor(
        executor,
        fetch_images_from_urls,
        url_list,
        batch_dir,
    )

    images = list_batch_images(batch_dir, bid)
    return {
        "batch_id": bid,
        "count": len(images),
        "fetched": len(fetch_res.get("images", [])),
        "images": images,
        "warnings": fetch_res.get("warnings", []),
        "blocked": fetch_res.get("blocked", False),
    }


@app.get("/api/batches/{batch_id}/images/{filename}")
async def get_batch_image(batch_id: str, filename: str, download: bool = False):
    batch_dir = resolve_batch_dir(batch_id, create=False)
    safe_name = os.path.basename(filename.replace("\\", "/"))
    ext = os.path.splitext(safe_name)[1].lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise HTTPException(status_code=400, detail="Invalid image filename.")
    full_path = os.path.realpath(os.path.join(batch_dir, safe_name))
    if os.path.dirname(full_path) != os.path.realpath(batch_dir) or not os.path.isfile(full_path):
        raise HTTPException(status_code=404, detail="Image not found.")
    if download:
        return FileResponse(
            full_path,
            filename=safe_name,
            headers={"Content-Disposition": f'attachment; filename="{safe_name}"'},
        )
    return FileResponse(full_path)


@app.get("/api/batches/{batch_id}/download")
async def download_batch_zip(batch_id: str):
    """Download all images in a batch as a single ZIP archive."""
    batch_dir = resolve_batch_dir(batch_id, create=False)
    images = list_batch_images(batch_dir, batch_id)
    if not images:
        raise HTTPException(status_code=404, detail="No images in this batch to download.")

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_STORED) as zf:
        for img in images:
            full_path = os.path.join(batch_dir, img["name"])
            if os.path.isfile(full_path):
                zf.write(full_path, arcname=img["name"])
    buf.seek(0)

    out_name = f"fb_images_{batch_id}.zip"
    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{out_name}"'},
    )


@app.delete("/api/batches/{batch_id}/images/{filename}")
async def delete_batch_image(batch_id: str, filename: str):
    batch_dir = resolve_batch_dir(batch_id, create=False)
    safe_name = os.path.basename(filename.replace("\\", "/"))
    full_path = os.path.realpath(os.path.join(batch_dir, safe_name))
    if os.path.dirname(full_path) != os.path.realpath(batch_dir) or not os.path.isfile(full_path):
        raise HTTPException(status_code=404, detail="Image not found.")
    os.remove(full_path)
    images = list_batch_images(batch_dir, batch_id)
    return {"batch_id": batch_id, "count": len(images), "images": images}


@app.delete("/api/batches/{batch_id}")
async def delete_batch(batch_id: str):
    batch_dir = resolve_batch_dir(batch_id, create=False)
    shutil.rmtree(batch_dir, ignore_errors=True)
    return {"status": "deleted", "batch_id": batch_id}


def parse_pages(page_mode: str, page_range_str: str, total_pages: int) -> List[int]:
    if page_mode == "all":
        return list(range(1, total_pages + 1))

    if page_mode == "single":
        try:
            val = int(page_range_str.strip())
            return [val] if 1 <= val <= total_pages else [1]
        except ValueError:
            return [1]

    pages = set()
    parts = page_range_str.replace(" ", "").split(",")
    for part in parts:
        if not part:
            continue
        if "-" in part:
            try:
                start, end = part.split("-", 1)
                s = max(1, int(start))
                e = min(total_pages, int(end))
                if s <= e:
                    pages.update(range(s, e + 1))
            except ValueError:
                pass
        else:
            try:
                val = int(part)
                if 1 <= val <= total_pages:
                    pages.add(val)
            except ValueError:
                pass

    result = sorted(list(pages))
    return result if result else [1]


def run_extraction_worker(job: ExtractionJob):
    """Background worker executing the extraction pipeline."""
    job.start_time = time.time()
    job.status = "running"
    source_label = (
        f"{len(job.image_paths)} image(s)"
        if job.image_paths
        else f"{len(job.pages)} pages from {os.path.basename(job.pdf_path or '')}"
    )
    job.add_log(f"Extraction job started. Processing {source_label}...")

    try:
        extractor = CKLGradeExtractor(
            search_text=job.search_text or "",
            zoom=job.zoom,
            ocr_lang="khm+eng",
        )
        job.extractor = extractor

        if job.image_paths:
            extractor.process_images(
                image_paths=job.image_paths,
                on_progress=lambda p: job.push_progress(p),
                on_row=lambda r: job.push_row(r),
                on_log=lambda l: job.add_log(l),
            )
        else:
            extractor.process_pdf(
                pdf_path=job.pdf_path,
                pages=job.pages,
                on_progress=lambda p: job.push_progress(p),
                on_row=lambda r: job.push_row(r),
                on_log=lambda l: job.add_log(l),
            )

        if extractor.is_cancelled:
            job.finish(status="cancelled")
        else:
            job.finish(status="completed")
            job.add_log(f"Extraction finished successfully! Found {len(job.results)} records.")

    except Exception as ex:
        import traceback
        err_msg = str(ex)
        job.add_log(f"ERROR: {err_msg}\n{traceback.format_exc()}")
        job.finish(status="error", error=err_msg)


@app.post("/api/process")
async def start_process(req: ProcessRequest):
    job_id = str(uuid.uuid4())[:8]

    if req.image_batch_id:
        batch_dir = resolve_batch_dir(req.image_batch_id, create=False)
        image_items = list_batch_images(batch_dir, req.image_batch_id)
        if not image_items:
            raise HTTPException(status_code=400, detail="Image batch is empty. Upload or fetch images first.")
        image_paths = [os.path.join(batch_dir, item["name"]) for item in image_items]
        target_pages = list(range(1, len(image_paths) + 1))
        job = ExtractionJob(
            job_id=job_id,
            pdf_path=None,
            search_text=req.search_text.strip() if req.search_text else "",
            pages=target_pages,
            zoom=req.zoom or 2.5,
            image_paths=image_paths,
        )
    elif req.pdf_path:
        pdf_path = resolve_pdf_path(req.pdf_path)

        doc = fitz.open(pdf_path)
        total_doc_pages = len(doc)
        doc.close()

        target_pages = parse_pages(req.page_mode, req.page_range or "", total_doc_pages)

        job = ExtractionJob(
            job_id=job_id,
            pdf_path=pdf_path,
            search_text=req.search_text.strip() if req.search_text else "",
            pages=target_pages,
            zoom=req.zoom or 2.5,
        )
    else:
        raise HTTPException(status_code=400, detail="Provide either pdf_path or image_batch_id.")

    job.loop = asyncio.get_event_loop()
    JOBS[job_id] = job

    # Dispatch to background thread
    threading.Thread(target=run_extraction_worker, args=(job,), daemon=True).start()

    return {
        "job_id": job_id,
        "total_pages_to_process": len(target_pages),
        "pages": target_pages[:10] + (["..."] if len(target_pages) > 10 else []),
    }


@app.get("/api/jobs/{job_id}/stream")
async def stream_job_events(job_id: str):
    """Server-Sent Events stream for live progress, row findings, and logs."""
    if job_id not in JOBS:
        raise HTTPException(status_code=404, detail="Job not found")

    job = JOBS[job_id]

    async def event_generator():
        # First send initial state
        initial_payload = {
            "status": job.status,
            "progress": job.progress,
            "existing_rows": job.results,
            "logs": job.logs[-20:],
        }
        import json
        yield f"event: init\ndata: {json.dumps(initial_payload, ensure_ascii=False)}\n\n"

        while True:
            try:
                event = await asyncio.wait_for(job.event_queue.get(), timeout=25.0)
                yield f"event: {event['type']}\ndata: {json.dumps(event['data'], ensure_ascii=False)}\n\n"
                if event['type'] == 'done':
                    break
            except asyncio.TimeoutError:
                # Send keep-alive comment
                yield ": keep-alive\n\n"
                if job.status in ["completed", "cancelled", "error"]:
                    break

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )


@app.get("/api/jobs/{job_id}/results")
async def get_job_results(job_id: str):
    if job_id not in JOBS:
        raise HTTPException(status_code=404, detail="Job not found")

    job = JOBS[job_id]

    # Compute statistics
    results = job.results
    science_count = sum(1 for r in results if "វិទ្យាសាស្រ្តសង្គម" not in str(r.get("ផ្នែក", "")) and "វិទ្យាសាស្រ្ត" in str(r.get("ផ្នែក", "")))
    social_count = sum(1 for r in results if "វិទ្យាសាស្រ្តសង្គម" in str(r.get("ផ្នែក", "")))
    
    passed_count = sum(1 for r in results if any(pass_term in str(r.get("លទ្ធផល", "")) for pass_term in ["ជាប់", "ជាប់ស្ថាពរ", "Pass", "PASS"]))
    failed_count = sum(1 for r in results if any(fail_term in str(r.get("លទ្ធផល", "")) for fail_term in ["ធ្លាក់", "FAIL", "Fail"]))

    # Grade counts
    grade_distribution = {"A": 0, "B": 0, "C": 0, "D": 0, "E": 0, "F": 0, "Other": 0}
    for r in results:
        g = str(r.get("និទ្ទេស", "")).strip().upper()
        if g in grade_distribution:
            grade_distribution[g] += 1
        elif g:
            grade_distribution["Other"] += 1

    return {
        "job_id": job.job_id,
        "status": job.status,
        "total_rows": len(results),
        "stats": {
            "science_count": science_count,
            "social_count": social_count,
            "passed_count": passed_count,
            "failed_count": failed_count,
            "grade_distribution": grade_distribution,
        },
        "results": results,
    }


@app.post("/api/jobs/{job_id}/cancel")
async def cancel_job(job_id: str):
    if job_id not in JOBS:
        raise HTTPException(status_code=404, detail="Job not found")
    job = JOBS[job_id]
    if job.extractor:
        job.extractor.cancel()
    job.finish(status="cancelled")
    job.add_log("Job was cancelled by user.")
    return {"status": "cancelled"}


@app.get("/api/jobs/{job_id}/export/csv")
async def export_job_csv(job_id: str):
    if job_id not in JOBS:
        raise HTTPException(status_code=404, detail="Job not found")
    job = JOBS[job_id]
    out_name = f"ckl_results_{job_id}.csv"
    out_path = os.path.join(EXPORTS_DIR, out_name)
    export_to_csv(job.results, out_path)
    return FileResponse(
        out_path,
        filename=out_name,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={out_name}"}
    )


@app.get("/api/jobs/{job_id}/export/excel")
async def export_job_excel(job_id: str):
    if job_id not in JOBS:
        raise HTTPException(status_code=404, detail="Job not found")
    job = JOBS[job_id]
    out_name = f"ckl_results_{job_id}.xlsx"
    out_path = os.path.join(EXPORTS_DIR, out_name)
    export_to_excel(job.results, out_path)
    return FileResponse(
        out_path,
        filename=out_name,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={out_name}"}
    )


if __name__ == "__main__":
    import uvicorn
    print("Starting CKL Grade Extractor Web Application at http://127.0.0.1:8000 ...")
    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=True)
