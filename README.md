# Bac ii filter Grade by SAK (v1.0.0)

**Version:** `v1.0.0` · **Platforms:** Windows x64 | macOS (Apple Silicon / Intel) · **Mode:** 100% Local & Offline-Ready (`http://127.0.0.1:8000`)

A local AI & OCR-powered desktop web application that extracts student candidate tables, subject grades, and pass/fail results from official Cambodian Ministry of Education, Youth and Sport (MoEYS) Baccalaureate (**BacII / បាក់ឌុប**) **PDF booklets** and **Facebook result images** — with **zero Python or Tesseract installation required** when using the portable `.zip` release.

[Download v1.0.0](https://github.com/viraksak/bacii-filter-grade/releases/latest) · [Quick Start](#-quick-start) · [How to Use](#-how-to-use) · [Facebook Image Guide](#-collecting-260-images-from-facebook) · [FAQ](#-faq--troubleshooting)

> [!NOTE]
> Independent student/educator tool for filtering and exporting published BacII result tables. Runs completely locally at `127.0.0.1:8000` — no account login required, and no data is sent to any external server.

---

## Table of Contents
- [What is Bac ii filter Grade by SAK?](#what-is-bac-ii-filter-grade-by-sak)
- [Key Features](#key-features)
- [Download](#download)
- [Quick Start](#-quick-start)
- [How to Use](#-how-to-use)
- [Collecting 260+ Images from Facebook](#-collecting-260-images-from-facebook)
- [Share with a Friend / Run from Source](#share-with-a-friend--run-from-source)
- [FAQ & Troubleshooting](#-faq--troubleshooting)

---

## What is Bac ii filter Grade by SAK?

Official BacII results are often published as massive **270-page PDFs** or **hundreds of Facebook images**. Instead of manually scrolling through hundreds of pages to find students from a specific school or district (`អាគតដ្ឋាន`), **Bac ii filter Grade by SAK** automates the entire workflow locally on your PC:

1. **PDF Extraction:** Reads multi-page MoEYS BacII PDFs, detects table grids, filters by your keyword (e.g. `ចំការលើ`, `ស្គន់`, or all students), and streams results live.
2. **Facebook & Image Extraction:** Accepts pasted Facebook post/image URLs, **Get FB Images** bookmarklet batches, dragged `.jpg`/`.png`/`.webp`/`.zip` files, or `Ctrl+V` clipboard screenshots.
3. **Color Grade Recognition & Export:** Recognizes official MoEYS color-coded grades (`A`–`F`), classifies Science (`វិទ្យាសាស្រ្ត`) vs. Social Science (`វិទ្យាសាស្រ្តសង្គម`), and exports clean **CSV** and multi-sheet **Excel (`.xlsx`)** files.

---

## Key Features

- **Zero-Install Portable Windows App:** Bundles Python, FastAPI, OpenCV, PyMuPDF, Tesseract-OCR, and the high-accuracy `tessdata_best` Khmer model (`khm.traineddata`) in one `.zip`.
- **Dual Source Modes (`📄 ឯកសារ PDF` & `🖼️ រូបភាព / Facebook`):**
  - Upload or select local `.pdf` files with Single Page, First 10 Pages, Custom Range (`1-5, 33, 50-60`), or All Pages modes.
  - Fetch public Facebook image links, upload up to 300 MB `.zip` archives or 260+ images at once, or paste screenshots directly with `Ctrl+V`.
  - Built-in **🔖 Get FB Images** browser bookmarklet (no Chrome extension required) to collect all photos from a Facebook Photo Viewer / Album in 1 round without duplicates.
- **Authentic MoEYS Color Grade Detection:**
  - `A`: Red (ក្រហម) · `B`: Magenta (ផ្កាឈូក) · `C`: Dark Red (ក្រហមចាស់) · `D`: Green (បៃតង) · `E`: Blue (ខៀវ) · `F`: Black/Slate (ខ្មៅ)
  - Dedicated Khmer-only OCR preprocessing (`lang="khm"`, border trimming, unsharp masking, white padding) to reduce English hallucinations on Khmer names.
- **Real-Time Live Dashboard:**
  - Server-Sent Events (SSE) progress bar, elapsed timer, live candidate count, and collapsible activity logs.
  - Analytics summary (Total, Science, Social Science, Grade A–F distribution), in-table search, stream tabs, candidate detail modal, **CSV** (`utf-8-sig`), and **Excel (`.xlsx`)** export.

---

## Download

> [!IMPORTANT]
> Download the pre-built **Portable Windows ZIP** from the [Releases page](https://github.com/viraksak/bacii-filter-grade/releases/latest) (do **not** use GitHub's "Source code (zip)" button unless you intend to run from Python source).

| Platform | Official Package | Format | Size | Launcher |
| :--- | :--- | :--- | :--- | :--- |
| **Windows x64** | [BacII-Filter-Grade-by-SAK-windows-x64.zip](https://github.com/viraksak/bacii-filter-grade/releases/download/v1.0.0/BacII-Filter-Grade-by-SAK-windows-x64.zip) | `.zip` | `278,390,526` bytes (~265.5 MB) | `BacII-Filter-Grade.exe` |
| **macOS (Apple Silicon / Intel)** | [BacII-Filter-Grade-by-SAK-macos.zip](https://github.com/viraksak/bacii-filter-grade/releases/download/v1.0.0/BacII-Filter-Grade-by-SAK-macos.zip) | `.zip` | *(Built via GitHub Actions)* | `BacII-Filter-Grade` |

**SHA-256 Checksum (Windows x64):**
```text
02D58CE93F75198E4E022B3AC02307BBA3CDC3A44B319CDD00DB0ED99D1D856D  BacII-Filter-Grade-by-SAK-windows-x64.zip
```
Verify in PowerShell before extracting (optional):
```powershell
Get-FileHash .\BacII-Filter-Grade-by-SAK-windows-x64.zip -Algorithm SHA256
```

---

## 🚀 Quick Start

### Windows x64
1. **Download** `BacII-Filter-Grade-by-SAK-windows-x64.zip` (or local `dist/BacII-Filter-Grade-by-SAK.zip`).
2. **Extract the entire `.zip`** to a short folder path on your drive (e.g. `D:\BacII-Filter-Grade\`).
   > Do not run the `.exe` directly inside the Windows ZIP preview window.
3. Open the extracted `BacII-Filter-Grade` folder and **double-click `BacII-Filter-Grade.exe`**.
   - Keep the console window open while using the app.
   - Your browser will open automatically to **`http://127.0.0.1:8000`**.
4. When finished, close the console window (or press `Ctrl+C`) to stop the server cleanly.

### macOS (Apple Silicon / Intel)
1. **Download** `BacII-Filter-Grade-by-SAK-macos.zip` and extract it.
2. Open **Terminal** in the extracted `BacII-Filter-Grade` folder and run:
   ```bash
   chmod +x BacII-Filter-Grade
   ./BacII-Filter-Grade
   ```
   *(If macOS shows a Gatekeeper warning for an app downloaded from the Internet, allow it in **System Settings → Privacy & Security → Open Anyway**.)*
3. Your browser will open to **`http://127.0.0.1:8000`**. Press `Ctrl+C` in Terminal when finished.

---

## 📖 How to Use

### Mode A: Filter a PDF File
1. Stay on the **📄 ឯកសារ PDF** tab.
2. Select an existing PDF or drag-and-drop your `.pdf` file into the upload box.
3. Enter your **Search Keyword (`អាគតដ្ឋាន`)** — e.g. `ចំការលើ`, `ស្គន់`, or leave blank / click **ទាំងអស់ (All)** to extract every student.
4. Choose a **Page Range** (try **Test Page `33`** first to verify results in seconds, then run **All Pages**).
5. Click **ចាប់ផ្ដើមស្រង់ទិន្នន័យ (Start Extraction)**, monitor live results, and click **CSV** or **Excel (.xlsx)** to export.

### Mode B: Filter Images (Uploaded or Pasted)
1. Switch to the **🖼️ រូបភាព / Facebook** tab.
2. Drag-and-drop multiple `.jpg`/`.png`/`.webp` images or a `.zip` file (up to 300 MB), **or** right-click any image on Facebook → **Copy image** → press **`Ctrl+V`** inside the app.
3. Enter your filter keyword (or leave blank for all) and click **Start Extraction**.

---

## 🔖 Collecting 260+ Images from Facebook

Facebook only exposes the first **5 preview images** to unauthenticated URL fetches. To collect all images from a multi-photo Facebook post (no Chrome extension required):

1. In the app's **🖼️ រូបភាព / Facebook** tab, **drag** the **🔖 Get FB Images** button onto your browser's **Bookmarks Bar** (`Ctrl+Shift+B` to show it). *(Or click it once to copy the code, then right-click Bookmarks Bar → Add page → Paste into URL.)*
2. Open the Facebook post in Chrome/Edge and click the first photo (or the `+255` tile) to open the **Facebook Photo Viewer**.
3. Click **Get FB Images** on your Bookmarks Bar to open the floating collector.
4. Click **Start**:
   - It starts from `0`, automatically steps through each photo, deduplicates, and **stops automatically after 1 full round**.
   - You can also click **Stop & Copy** anytime.
5. Click **Send to BacII Tool** (or paste the copied URLs into the URL box and click **🌐 ទាញយករូបភាព**), then click **Start Extraction**.

---

## Share with a Friend / Run from Source

### Run from Source (Developers)
- Double-click [`run.bat`](./run.bat) (auto-detects `.venv` or Python 3.11) or run:
  ```bash
  python run_app.py
  ```
- **Build the portable `.zip` yourself:**
  ```bash
  python build_portable.py
  ```
  Outputs `dist/BacII-Filter-Grade/` and `dist/BacII-Filter-Grade-by-SAK.zip`.

### Share on Same Wi-Fi
Run `run.bat --share` (optionally set `APP_USER` and `APP_PASSWORD` environment variables). Keep the window open and share your LAN URL (`http://<your-ip>:8000`).

---

## 📁 Project Structure

```text
bacii-filter-grade/
├── core/
│   ├── __init__.py          # Package exports
│   ├── extractor.py         # Table line detection, MoEYS color grades & Khmer OCR
│   ├── fb_fetcher.py        # Facebook post & direct image URL downloader
│   └── export.py            # CSV (utf-8-sig) and multi-sheet Excel (.xlsx) export
├── static/
│   ├── index.html           # Web UI (PDF & Facebook/Image modes)
│   ├── app.js               # Client state, SSE stream & Get FB Images bookmarklet
│   ├── style.css            # Dark/light theme styles
│   └── favicon.ico          # App logo & favicon
├── tessdata/
│   ├── khm.traineddata      # Tesseract tessdata_best Khmer model (8.1 MB)
│   ├── eng.traineddata      # English OCR model
│   └── osd.traineddata      # Orientation & script detection
├── .github/workflows/
│   └── release.yml          # Automated Windows & macOS release builds
├── server.py                # FastAPI server & API endpoints
├── run_app.py               # App launcher (opens browser & manages port)
├── run.bat                  # Windows 1-click launcher
├── build_portable.py        # PyInstaller portable Windows bundle builder
├── Dockerfile               # Container deployment config
└── requirements.txt         # Python dependencies
```

---

## ❓ FAQ & Troubleshooting

- **Windows Defender / SmartScreen pops up when opening `BacII-Filter-Grade.exe`:**
  - Click **More info → Run anyway** (standard warning for unsigned local `.exe` builds).
- **Facebook link only fetched 5 images:**
  - That is Facebook's unauthenticated preview limit. Use the **🔖 Get FB Images** bookmarklet inside Facebook's Photo Viewer, or drop a downloaded `.zip` of the album.
- **Khmer name spelling has a minor vowel difference on compressed Facebook JPEGs:**
  - Facebook JPEG compression blurs small 1–2 px Khmer diacritics. Use full-resolution Photo Viewer images or the official MoEYS PDF for highest accuracy. Grades (`A–F`) use MoEYS color detection and remain accurate.
- **Port `8000` is already in use:**
  - `run_app.py` automatically frees port `8000` on startup, or you can set `PORT=8080` before launching.
