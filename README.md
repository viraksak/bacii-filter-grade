# Bac II Filter Grade by SAK

**Version:** v1.0.0 · **Windows 10/11 & macOS** · **100% Local Processing**

A local OCR-powered application for extracting, searching, and filtering Cambodian BacII examination results from official MoEYS PDF documents and Facebook result images.

Find student names, subject grades, and exam results without manually searching through hundreds of pages.

## ✨ Features

- **PDF Extraction:** Process multi-page BacII result documents.
- **Image & Facebook Support:** Import images, screenshots, ZIP files, and Facebook result photos.
- **Khmer OCR:** Recognize Khmer student names using a bundled OCR model.
- **Grade Recognition:** Detect official MoEYS color-coded grades (A–F).
- **Smart Filtering:** Search by school, district, or keywords.
- **Data Export:** Export results to CSV and Excel (.xlsx).
- **Live Dashboard:** Track extraction progress, candidate counts, and grade statistics.

## 📥 Download

Get the latest release from [GitHub Releases](https://github.com/viraksak/bacii-filter-grade/releases/latest).

| Platform | Package |
|---|---|
| Windows x64 | [BacII-Filter-Grade-by-SAK-windows-x64.zip](https://github.com/viraksak/bacii-filter-grade/releases/download/v1.0.0/BacII-Filter-Grade-by-SAK-windows-x64.zip) |
| macOS | [BacII-Filter-Grade-by-SAK-macos.zip](https://github.com/viraksak/bacii-filter-grade/releases/download/v1.0.0/BacII-Filter-Grade-by-SAK-macos.zip) |

## 🚀 Installation (Windows 10/11)

**No Python, IDE, or Tesseract installation required.**

1. Download the Windows ZIP package.
2. Extract the ZIP to a folder on your computer.
3. Open the extracted folder.
4. Double-click `BacII-Filter-Grade.exe`.
5. Your browser will automatically open at **http://127.0.0.1:8000**.

**Windows SmartScreen:** If a security warning appears, click **More info → Run anyway**.

To close the application, close the console window or press `Ctrl + C`.

All required components, including Python, Tesseract OCR, and the Khmer language model, are bundled inside the Windows portable package.

## 📖 How to Use

**PDF Mode**
1. Upload a BacII PDF document.
2. Enter a school or district keyword, or select All.
3. Choose the pages to process.
4. Start extraction and export your results.

**Image / Facebook Mode**
1. Upload images, screenshots, or a ZIP archive.
2. Alternatively, paste screenshots using `Ctrl + V`.
3. Enter a search keyword or select All.
4. Start extraction and export your results.

**Facebook Album:** Use the built-in Get FB Images bookmarklet to collect multiple photos from Facebook albums.

## 🛠️ Run from Source

For developers with Python installed:

```bash
python run_app.py
```

Build the portable package:

```bash
python build_portable.py
```

## ❓ Notes

- The application processes data locally at `127.0.0.1:8000`.
- No account, cloud service, or external AI API is required.
- Internet access is needed to retrieve images from Facebook links.
- For best OCR accuracy, use high-resolution images or official PDF documents.
- macOS users may need to install Tesseract separately with the current release.
- This is an independent student/educator tool and is not affiliated with or officially endorsed by MoEYS.

---

**Developed by Viraksak KOY**
