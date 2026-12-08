import os
import re
import sys
import shutil
import cv2
import fitz
import numpy as np
import pytesseract
from typing import Callable, Dict, List, Optional, Any

# ============================================================
# TESSERACT AUTO-DETECTION & ENVIRONMENT SETUP
# ============================================================
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = (
    os.path.dirname(sys.executable)
    if getattr(sys, "frozen", False)
    else os.path.dirname(CURRENT_DIR)
)

TESSERACT_CANDIDATES = [
    os.path.join(PROJECT_ROOT, "tesseract", "tesseract.exe"),
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    r"C:\Users\MSI\AppData\Local\Programs\Tesseract-OCR\tesseract.exe",
    r"C:\Users\MSI\AppData\Local\Tesseract-OCR\tesseract.exe",
    r"D:\Tesseract-OCR\tesseract.exe",
]

# Set tesseract binary (prefer bundled portable tesseract first)
_found_tess = False
for path in TESSERACT_CANDIDATES:
    if os.path.exists(path):
        pytesseract.pytesseract.tesseract_cmd = path
        _found_tess = True
        break
if not _found_tess and shutil.which("tesseract"):
    pytesseract.pytesseract.tesseract_cmd = shutil.which("tesseract")

# Workspace tessdata path
LOCAL_TESSDATA = os.path.join(PROJECT_ROOT, "tessdata")

if os.path.exists(LOCAL_TESSDATA):
    os.environ["TESSDATA_PREFIX"] = LOCAL_TESSDATA


# ============================================================
# TABLE COLUMNS (Identical to original notebook)
# ============================================================
COLUMNS = [
    "លេខ",
    "គោត្តនាម និង នាម",
    "ភេទ",
    "អាគតដ្ឋាន",
    "ថ្ងៃ-ខែ-ឆ្នាំកំណើត",
    # 7 subject grades
    "ខ្មែរ",
    "គណិតវិទ្យា",
    "គីមី",
    "រូបវិទ្យា",
    "ជីវវិទ្យា",
    "ប្រវត្តិ",
    "ភាសា",
    # Result
    "លទ្ធផល",
    # Final grade
    "និទ្ទេស",
    # Other
    "ផ្សេងៗ",
]

ADDRESS_COL = 3
KHMER_ONLY_COLS = {1, 2, 3, 12}
GRADE_COLS = [5, 6, 7, 8, 9, 10, 11]
RESULT_COL = 12
FINAL_GRADE_COL = 13


# ============================================================
# TEXT CLEANING & OCR HELPERS
# ============================================================
def clean_text(text: Optional[str]) -> str:
    if text is None:
        return ""
    text = str(text)
    text = text.replace("\n", " ").replace("\r", " ")
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def ocr_cell(cell: np.ndarray, ocr_lang: str = "khm+eng") -> str:
    if cell is None or cell.size == 0:
        return ""
    try:
        gray = cv2.cvtColor(cell, cv2.COLOR_BGR2GRAY)
        h, w = gray.shape
        if h > 10 and w > 10:
            gray = gray[2:h - 2, 2:w - 2]
        gray = cv2.resize(gray, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
        gray = cv2.normalize(gray, None, 0, 255, cv2.NORM_MINMAX)
        blur = cv2.GaussianBlur(gray, (0, 0), 1.2)
        sharp = cv2.addWeighted(gray, 1.4, blur, -0.4, 0)
        padded = cv2.copyMakeBorder(sharp, 16, 16, 20, 20, cv2.BORDER_CONSTANT, value=255)
        text = pytesseract.image_to_string(padded, lang=ocr_lang, config="--psm 7")
        return clean_text(text).strip("|=_ ")
    except Exception:
        return ""


# ============================================================
# GRADE COLOR DETECTION (Identical to original notebook)
# A = RED
# B = MAGENTA
# C = DARK RED
# D = GREEN
# E = BLUE
# F = BLACK
# ============================================================
def detect_grade_by_color(cell: np.ndarray) -> str:
    if cell is None or cell.size == 0:
        return ""

    rgb = cv2.cvtColor(cell, cv2.COLOR_BGR2RGB)
    h, w = rgb.shape[:2]

    margin_y = max(2, int(h * 0.12))
    margin_x = max(2, int(w * 0.12))

    if h > margin_y * 2 and w > margin_x * 2:
        rgb = rgb[margin_y:h - margin_y, margin_x:w - margin_x]

    pixels = rgb.reshape(-1, 3).astype(np.float32)

    # Ignore white / very light background and dark black noise
    brightness = pixels.mean(axis=1)
    colorful = pixels[(brightness < 245) & (brightness > 30)]

    if len(colorful) == 0:
        return "F"

    r = colorful[:, 0]
    g = colorful[:, 1]
    b = colorful[:, 2]

    red_mask = (r > 120) & (r > g * 1.35) & (r > b * 1.35)
    magenta_mask = (
        (r > 100) & (b > 90) & (g < 130) & (r > g * 1.20) & (b > g * 1.15)
    )
    blue_mask = (b > 100) & (b > r * 1.25) & (b > g * 1.15)
    green_mask = (g > 70) & (g > r * 1.15) & (g > b * 1.10)

    red_count = int(np.sum(red_mask))
    magenta_count = int(np.sum(magenta_mask))
    blue_count = int(np.sum(blue_mask))
    green_count = int(np.sum(green_mask))

    total = max(len(colorful), 1)

    red_ratio = red_count / total
    magenta_ratio = magenta_count / total
    blue_ratio = blue_count / total
    green_ratio = green_count / total

    scores = {
        "A/C": red_ratio,
        "B": magenta_ratio,
        "E": blue_ratio,
        "D": green_ratio,
    }

    strongest = max(scores, key=scores.get)
    strongest_score = scores[strongest]

    if strongest_score < 0.003:
        return "F"

    if strongest == "B":
        return "B"
    if strongest == "E":
        return "E"
    if strongest == "D":
        return "D"

    if strongest == "A/C":
        red_pixels = colorful[red_mask]
        if len(red_pixels) > 0:
            average_red = np.mean(red_pixels[:, 0])
            average_green = np.mean(red_pixels[:, 1])
            # Bright red -> A, Dark red -> C
            if average_red > 175 and (average_red - average_green) > 80:
                return "A"
            return "C"

    return "F"


def ocr_grade(cell: np.ndarray) -> str:
    if cell is None or cell.size == 0:
        return ""

    color_grade = detect_grade_by_color(cell)
    if color_grade in ["A", "B", "C", "D", "E", "F"]:
        return color_grade

    # OCR backup
    try:
        gray = cv2.cvtColor(cell, cv2.COLOR_BGR2GRAY)
        gray = cv2.resize(gray, None, fx=5, fy=5, interpolation=cv2.INTER_CUBIC)
        _, binary = cv2.threshold(gray, 180, 255, cv2.THRESH_BINARY)
        text = pytesseract.image_to_string(
            binary,
            lang="eng",
            config="--psm 10 -c tessedit_char_whitelist=ABCDEF",
        )
        text = text.strip().upper()
        match = re.search(r"[ABCDEF]", text)
        if match:
            return match.group(0)
    except Exception:
        pass

    return ""


# ============================================================
# STREAM DETECTION (Science vs. Social Science)
# ============================================================
def detect_stream(page_image: np.ndarray, ocr_lang: str = "khm+eng") -> str:
    height, width = page_image.shape[:2]
    header = page_image[0:int(height * 0.12), 0:width]
    header = cv2.resize(header, None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)

    try:
        text = pytesseract.image_to_string(header, lang=ocr_lang, config="--psm 6")
        text = clean_text(text)
        normalized = re.sub(r"\s+", "", text)

        # Social Science checked first
        if "វិទ្យាសាស្រ្តសង្គម" in normalized or "វិទ្យាសាស្ត្រសង្គម" in normalized:
            return "វិទ្យាសាស្រ្តសង្គម"

        if "វិទ្យាសាស្រ្ត" in normalized or "វិទ្យាសាស្ត្រ" in normalized:
            return "វិទ្យាសាស្រ្ត"
    except Exception:
        pass

    return "មិនស្គាល់"


# ============================================================
# TABLE LINE DETECTION (Vertical & Horizontal)
# ============================================================
def detect_vertical_lines(image: np.ndarray) -> List[int]:
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    binary = cv2.threshold(gray, 180, 255, cv2.THRESH_BINARY_INV)[1]
    height, width = binary.shape

    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(30, height // 25)))
    vertical = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)
    projection = vertical.sum(axis=0)
    threshold = height * 255 * 0.20

    candidates = np.where(projection > threshold)[0]
    groups = []
    if len(candidates) > 0:
        current = [candidates[0]]
        for x in candidates[1:]:
            if x - current[-1] <= 10:
                current.append(x)
            else:
                groups.append(current)
                current = [x]
        groups.append(current)

    return [int(np.mean(group)) for group in groups]


def detect_horizontal_lines(image: np.ndarray) -> List[int]:
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    binary = cv2.threshold(gray, 180, 255, cv2.THRESH_BINARY_INV)[1]
    height, width = binary.shape

    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (max(50, width // 30), 1))
    horizontal = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)
    projection = horizontal.sum(axis=1)
    threshold = width * 255 * 0.20

    candidates = np.where(projection > threshold)[0]
    groups = []
    if len(candidates) > 0:
        current = [candidates[0]]
        for y in candidates[1:]:
            if y - current[-1] <= 8:
                current.append(y)
            else:
                groups.append(current)
                current = [y]
        groups.append(current)

    return [int(np.mean(group)) for group in groups]


def clean_lines(lines: List[int], minimum_distance: int) -> List[int]:
    if not lines:
        return []
    lines = sorted(lines)
    cleaned = [lines[0]]
    for value in lines[1:]:
        if value - cleaned[-1] >= minimum_distance:
            cleaned.append(value)
    return cleaned


# ============================================================
# CKL GRADE EXTRACTOR CLASS
# ============================================================
class CKLGradeExtractor:
    def __init__(
        self,
        search_text: str = "ចំការលើ",
        zoom: float = 2.5,
        ocr_lang: str = "khm+eng",
    ):
        self.search_text = search_text.strip() if search_text else ""
        self.zoom = zoom
        self.ocr_lang = ocr_lang
        self.last_good_vertical: Optional[List[int]] = None
        self.last_good_width: Optional[int] = None
        self.is_cancelled = False

    def reset_fallback_memory(self):
        self.last_good_vertical = None
        self.last_good_width = None
        self.is_cancelled = False

    def cancel(self):
        self.is_cancelled = True

    @staticmethod
    def _prepare_image_for_ocr(image: np.ndarray, min_width: int = 1800, target_width: int = 2200) -> np.ndarray:
        """Upscale smaller web/Facebook images so table lines and Khmer glyphs match PDF-render clarity."""
        if image is None or image.size == 0:
            return image
        height, width = image.shape[:2]
        if width < min_width and width > 0:
            scale = target_width / float(width)
            new_w = int(round(width * scale))
            new_h = int(round(height * scale))
            return cv2.resize(image, (new_w, new_h), interpolation=cv2.INTER_CUBIC)
        return image

    def extract_matching_rows(
        self,
        image: np.ndarray,
        page_number: int,
        log_cb: Optional[Callable[[str], None]] = None,
    ) -> List[Dict[str, Any]]:
        image = self._prepare_image_for_ocr(image)
        height, width = image.shape[:2]

        # 1. Detect Stream
        stream = detect_stream(image, self.ocr_lang)

        # 2. Detect Lines
        vertical = detect_vertical_lines(image)
        horizontal = detect_horizontal_lines(image)

        vertical = clean_lines(vertical, 15)
        horizontal = clean_lines(horizontal, 10)

        # Fallback if vertical lines missing
        if len(vertical) < 16:
            if self.last_good_vertical is not None and self.last_good_width is not None:
                scale = width / self.last_good_width
                vertical = [int(round(x * scale)) for x in self.last_good_vertical]
                if log_cb:
                    log_cb(f"Page {page_number}: using previous good page table columns")
            else:
                if log_cb:
                    log_cb(f"Page {page_number}: only {len(vertical)} vertical lines found (skipped)")
                return []

        # If too many vertical lines, select widest contiguous 16
        if len(vertical) > 16:
            best_group = None
            best_width = 0
            for i in range(len(vertical) - 15):
                group = vertical[i:i + 16]
                group_width = group[-1] - group[0]
                if group_width > best_width:
                    best_width = group_width
                    best_group = group
            vertical = best_group

        # Update good layout
        if len(vertical) >= 16:
            self.last_good_vertical = vertical.copy()
            self.last_good_width = width

        if len(horizontal) < 3:
            return []

        results = []

        for r in range(1, len(horizontal) - 1):
            if self.is_cancelled:
                break

            y1 = horizontal[r] + 3
            y2 = horizontal[r + 1] - 3

            if y2 <= y1:
                continue

            address_x1 = vertical[ADDRESS_COL] + 4
            address_x2 = vertical[ADDRESS_COL + 1] - 4
            address_cell = image[y1:y2, address_x1:address_x2]
            address_lang = "khm" if "khm" in self.ocr_lang else self.ocr_lang
            address_text = ocr_cell(address_cell, address_lang)

            # Check search filter (if search_text is non-empty)
            if self.search_text and (self.search_text not in address_text):
                continue

            # Match found! Extract entire row
            row = []
            for c in range(len(COLUMNS)):
                x1 = vertical[c] + 3
                x2 = vertical[c + 1] - 3

                if x2 <= x1:
                    row.append("")
                    continue

                cell = image[y1:y2, x1:x2]

                if c in GRADE_COLS or c == FINAL_GRADE_COL:
                    val = ocr_grade(cell)
                elif c == ADDRESS_COL:
                    # reuse already OCR'd address
                    val = address_text
                elif c in KHMER_ONLY_COLS:
                    val = ocr_cell(cell, "khm" if "khm" in self.ocr_lang else self.ocr_lang)
                else:
                    val = ocr_cell(cell, self.ocr_lang)

                row.append(val)

            # Clean student number
            num_match = re.search(r"\d{1,3}", row[0])
            if num_match:
                row[0] = num_match.group(0)

            record = {
                "PDF_Page": page_number,
                "ផ្នែក": stream,
            }
            for idx, col in enumerate(COLUMNS):
                record[col] = row[idx]

            results.append(record)
            if log_cb:
                log_cb(f"Found: {record.get('គោត្តនាម និង នាម', '')} ({record.get('ភេទ', '')}) - Result: {record.get('លទ្ធផល', '')} / Grade: {record.get('និទ្ទេស', '')}")

        return results

    def process_pdf(
        self,
        pdf_path: str,
        pages: Optional[List[int]] = None,
        on_progress: Optional[Callable[[Dict[str, Any]], None]] = None,
        on_row: Optional[Callable[[Dict[str, Any]], None]] = None,
        on_log: Optional[Callable[[str], None]] = None,
    ) -> List[Dict[str, Any]]:
        self.reset_fallback_memory()
        doc = fitz.open(pdf_path)
        total_doc_pages = len(doc)

        target_page_indices = []
        if pages:
            target_page_indices = [p - 1 for p in pages if 1 <= p <= total_doc_pages]
        else:
            target_page_indices = list(range(total_doc_pages))

        total_to_process = len(target_page_indices)
        all_results: List[Dict[str, Any]] = []

        if on_log:
            on_log(f"Starting processing {total_to_process} pages (Filter: '{self.search_text or 'ALL'}')")

        for idx, page_idx in enumerate(target_page_indices):
            if self.is_cancelled:
                if on_log:
                    on_log("Processing cancelled by user.")
                break

            page_number = page_idx + 1
            if on_progress:
                on_progress({
                    "current": idx + 1,
                    "total": total_to_process,
                    "page_number": page_number,
                    "percent": round(((idx + 1) / total_to_process) * 100, 1),
                    "total_found": len(all_results),
                })

            page = doc[page_idx]
            matrix = fitz.Matrix(self.zoom, self.zoom)
            pix = page.get_pixmap(matrix=matrix, alpha=False)

            image = np.frombuffer(pix.samples, dtype=np.uint8).reshape(
                pix.height, pix.width, 3
            )
            image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)

            page_results = self.extract_matching_rows(image, page_number, on_log)
            for item in page_results:
                all_results.append(item)
                if on_row:
                    on_row(item)

        doc.close()
        return all_results

    def process_images(
        self,
        image_paths: List[str],
        on_progress: Optional[Callable[[Dict[str, Any]], None]] = None,
        on_row: Optional[Callable[[Dict[str, Any]], None]] = None,
        on_log: Optional[Callable[[str], None]] = None,
    ) -> List[Dict[str, Any]]:
        self.reset_fallback_memory()
        total_to_process = len(image_paths)
        all_results: List[Dict[str, Any]] = []

        if on_log:
            on_log(f"Starting processing {total_to_process} image(s) (Filter: '{self.search_text or 'ALL'}')")

        for idx, img_path in enumerate(image_paths):
            if self.is_cancelled:
                if on_log:
                    on_log("Processing cancelled by user.")
                break

            page_number = idx + 1
            if on_progress:
                on_progress({
                    "current": idx + 1,
                    "total": total_to_process,
                    "page_number": page_number,
                    "percent": round(((idx + 1) / max(total_to_process, 1)) * 100, 1),
                    "total_found": len(all_results),
                })

            try:
                data = np.fromfile(img_path, dtype=np.uint8)
                image = cv2.imdecode(data, cv2.IMREAD_COLOR)
            except Exception as ex:
                image = None
                if on_log:
                    on_log(f"Image {page_number} ({os.path.basename(img_path)}): failed to read ({ex})")

            if image is None:
                if on_log:
                    on_log(f"Image {page_number} ({os.path.basename(img_path)}): skipped (unreadable image)")
                continue

            if on_log:
                on_log(f"Scanning image {page_number}/{total_to_process}: {os.path.basename(img_path)}")

            page_results = self.extract_matching_rows(image, page_number, on_log)
            for item in page_results:
                all_results.append(item)
                if on_row:
                    on_row(item)

        return all_results
