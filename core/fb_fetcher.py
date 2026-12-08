import html
import os
import re
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse, urlunparse

import httpx

ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff", ".tif"}
MAX_IMAGE_BYTES = 20 * 1024 * 1024
MAX_IMAGES_PER_FETCH = 350

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/128.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,km;q=0.8",
    "Cache-Control": "no-cache",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
}


def _is_facebook_host(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return any(
        host == d or host.endswith("." + d)
        for d in ("facebook.com", "fb.com", "fb.watch")
    )


def _is_direct_image_url(url: str) -> bool:
    parsed = urlparse(url)
    path_lower = parsed.path.lower()
    host_lower = (parsed.hostname or "").lower()
    if any(path_lower.endswith(ext) for ext in ALLOWED_IMAGE_EXTS):
        return True
    if "fbcdn.net" in host_lower and "static." not in host_lower:
        return True
    return False


def _unescape_fb_url(raw: str) -> str:
    s = raw.replace("\\/", "/")
    s = re.sub(
        r"\\u([0-9a-fA-F]{4})",
        lambda m: chr(int(m.group(1), 16)),
        s,
    )
    return html.unescape(s).strip()


def _is_relevant_fb_image(url: str) -> bool:
    lower = url.lower()
    if not lower.startswith(("http://", "https://")):
        return False
    if "fbcdn.net" not in lower and "fbsbx.com" not in lower:
        return False
    # Skip static UI icons, emojis, avatars, and tiny thumbnails
    skip_tokens = (
        "static.xx.fbcdn.net",
        "rsrc.php",
        "/emoji.php",
        "p50x50",
        "p64x64",
        "s50x50",
        "s64x64",
        "s100x100",
        "s160x160",
        "p100x100",
        "p160x160",
        "cp0",
        "t39.30808-1/",  # profile avatars
        "t1.30497-1/",   # default silhouette avatars
    )
    return not any(tok in lower for tok in skip_tokens)


def _extract_image_urls_from_html(page_html: str) -> List[str]:
    found: List[str] = []
    seen_keys = set()

    def add_url(raw_url: str):
        cleaned = _unescape_fb_url(raw_url)
        if not _is_relevant_fb_image(cleaned):
            return
        # Deduplicate by path (same image with different size/auth params)
        parsed = urlparse(cleaned)
        key = parsed.path
        if key not in seen_keys:
            seen_keys.add(key)
            found.append(cleaned)

    # 1. JSON embedded image URIs (high-res photo viewer / post payload)
    for pattern in (
        r'"(?:full_image|viewer_image|image|largeImage)"\s*:\s*\{[^{}]*"uri"\s*:\s*"(https?:[^"]+)"',
        r'"uri"\s*:\s*"(https?:\\?/\\?/scontent[^"]+)"',
        r'"src"\s*:\s*"(https?:\\?/\\?/scontent[^"]+)"',
    ):
        for match in re.findall(pattern, page_html):
            add_url(match)

    # 2. og:image / twitter:image meta tags
    for match in re.findall(
        r'<meta[^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\'][^>]+content=["\']([^"\']+)["\']',
        page_html,
        flags=re.IGNORECASE,
    ):
        add_url(match)

    # 3. Direct <img> tags pointing to scontent
    for match in re.findall(
        r'<img[^>]+src=["\'](https?://scontent[^"\']+)["\']',
        page_html,
        flags=re.IGNORECASE,
    ):
        add_url(match)

    return found


def _to_mbasic_url(url: str) -> Optional[str]:
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if "facebook.com" in host and host != "mbasic.facebook.com":
        return urlunparse(parsed._replace(netloc="mbasic.facebook.com"))
    return None


def _guess_extension(url: str, content_type: str) -> str:
    ct = (content_type or "").lower().split(";")[0].strip()
    ct_map = {
        "image/jpeg": ".jpg",
        "image/jpg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "image/bmp": ".bmp",
        "image/tiff": ".tiff",
    }
    if ct in ct_map:
        return ct_map[ct]
    path_ext = os.path.splitext(urlparse(url).path)[1].lower()
    if path_ext in ALLOWED_IMAGE_EXTS:
        return path_ext
    return ".jpg"


def _download_image(
    client: httpx.Client,
    img_url: str,
    dest_dir: str,
    index: int,
) -> Optional[Dict[str, Any]]:
    try:
        resp = client.get(
            img_url,
            headers={
                "User-Agent": BROWSER_HEADERS["User-Agent"],
                "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
                "Referer": "https://www.facebook.com/",
            },
            follow_redirects=True,
            timeout=20.0,
        )
        if resp.status_code >= 400:
            return None
        ct = resp.headers.get("content-type", "")
        data = resp.content
        if not data or len(data) > MAX_IMAGE_BYTES:
            return None
        # Verify it looks like an image
        if not ct.lower().startswith("image/") and not _is_direct_image_url(img_url):
            return None
        # Skip tiny icons (< 8 KB) that are unlikely to be exam result tables
        if len(data) < 8192:
            return None

        ext = _guess_extension(img_url, ct)
        filename = f"fb_{index:03d}{ext}"
        out_path = os.path.join(dest_dir, filename)
        with open(out_path, "wb") as f:
            f.write(data)

        return {
            "name": filename,
            "path": out_path,
            "size_bytes": len(data),
            "source_url": img_url,
        }
    except Exception:
        return None


def fetch_images_from_urls(urls: List[str], dest_dir: str) -> Dict[str, Any]:
    """
    Fetch images from a list of direct image URLs and/or Facebook post/photo URLs.
    Returns {"images": [...], "warnings": [...], "blocked": bool}.
    """
    os.makedirs(dest_dir, exist_ok=True)
    downloaded: List[Dict[str, Any]] = []
    warnings: List[str] = []
    blocked = False
    existing_files = [f for f in os.listdir(dest_dir) if os.path.splitext(f)[1].lower() in ALLOWED_IMAGE_EXTS]
    img_index = len(existing_files) + 1

    with httpx.Client(follow_redirects=True, timeout=20.0) as client:
        for raw_url in urls:
            url = (raw_url or "").strip()
            if not url:
                continue
            if not url.startswith(("http://", "https://")):
                warnings.append(f"Invalid URL skipped: {url}")
                continue

            if len(downloaded) >= MAX_IMAGES_PER_FETCH:
                warnings.append(f"Reached max limit of {MAX_IMAGES_PER_FETCH} images.")
                break

            # Case 1: Direct image URL (including scontent.fbcdn.net)
            if _is_direct_image_url(url):
                item = _download_image(client, url, dest_dir, img_index)
                if item:
                    downloaded.append(item)
                    img_index += 1
                else:
                    warnings.append(f"Could not download image: {url[:80]}")
                continue

            # Case 2: Facebook post / photo / album page
            if _is_facebook_host(url):
                candidate_urls: List[str] = []
                page_urls_to_try = [url]
                mbasic = _to_mbasic_url(url)
                if mbasic:
                    page_urls_to_try.append(mbasic)

                saw_login_wall = False
                for page_url in page_urls_to_try:
                    try:
                        resp = client.get(page_url, headers=BROWSER_HEADERS)
                        if resp.status_code >= 400:
                            continue
                        final_url = str(resp.url).lower()
                        text = resp.text or ""
                        if "/login" in final_url or "checkpoint" in final_url:
                            saw_login_wall = True
                        extracted = _extract_image_urls_from_html(text)
                        for u in extracted:
                            if u not in candidate_urls:
                                candidate_urls.append(u)
                        if candidate_urls:
                            break
                    except Exception:
                        continue

                if not candidate_urls:
                    blocked = True
                    if saw_login_wall:
                        warnings.append(
                            "Facebook required login to view this post. "
                            "Tip: Right-click the image on Facebook -> 'Copy image' (Ctrl+V here) "
                            "or 'Copy image address' and paste that URL."
                        )
                    else:
                        warnings.append(
                            "No public images could be extracted from that Facebook link. "
                            "Tip: Right-click the image on Facebook -> 'Copy image' and press Ctrl+V here, "
                            "or save the images and drag-and-drop them."
                        )
                    continue

                before_count = len(downloaded)
                for img_url in candidate_urls:
                    if len(downloaded) >= MAX_IMAGES_PER_FETCH:
                        break
                    item = _download_image(client, img_url, dest_dir, img_index)
                    if item:
                        downloaded.append(item)
                        img_index += 1

                if len(downloaded) == before_count:
                    blocked = True
                    warnings.append(
                        "Found image links on Facebook, but Facebook blocked downloading them directly. "
                        "Try copying the image (Ctrl+V) or saving & dropping the images here."
                    )
                continue

            # Case 3: Generic webpage or unknown URL - try direct download if Content-Type is image/*
            item = _download_image(client, url, dest_dir, img_index)
            if item:
                downloaded.append(item)
                img_index += 1
            else:
                warnings.append(f"URL did not return an image: {url[:80]}")

    return {
        "images": downloaded,
        "warnings": warnings,
        "blocked": blocked,
    }
