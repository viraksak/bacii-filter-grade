# Bac ii filter by SAK — Khmer National Exam Result Extractor Web App
ប្រព័ន្ធស្រង់ទិន្នន័យពិន្ទុបាក់ឌុបពីឯកសារ PDF

An AI and OCR-powered web application that automates extracting student candidate tables, subject grades, and overall pass/fail results from official Cambodian Ministry of Education, Youth and Sport (MoEYS) Baccalaureate (BacII / បាក់ឌុប) PDF booklets.

---

## 🔒 Original Code Preservation

The original Colab Jupyter Notebook has been preserved completely intact:
- Original file: [`cklgrade_full_fixed.ipynb`](./cklgrade_full_fixed.ipynb)
- Dedicated backup copy: [`cklgrade_full_fixed_original.ipynb`](./cklgrade_full_fixed_original.ipynb)

All original algorithms (table line morphology, Khmer stream detection, address filtering, 6-grade color detection for A, B, C, D, E, F, student number cleanup, and multi-sheet Excel generation) have been ported into clean, modular Python modules in [`core/`](./core).

---

## 🌟 Key Features

1. **Standalone Web Application**:
   - Modern, responsive single-page application (SPA) with dark/light mode toggle.
   - Built-in Khmer Unicode typography support using Google Fonts (`Kantumruy Pro` & `Outfit`).
   - Drag-and-drop PDF file upload or direct selection of existing PDFs in the workspace.

2. **Real-time Live Progress Streaming**:
   - Uses Server-Sent Events (SSE) to stream extraction progress page by page.
   - Displays live matching student rows as they are discovered without waiting for the full document to finish.
   - Real-time time elapsed counter, progress percentage, and live activity console.

3. **Smart Page Range & Test Modes**:
   - **Test Single Page**: Test on a single page (e.g. Page 33) in seconds to preview extraction results before running long jobs.
   - **First 10 Pages**: Quick batch run.
   - **Custom Range**: E.g. `1-5, 33, 50-60`.
   - **All Pages**: Full 270-page document processing.

4. **Authentic MoEYS Color Grade Detection**:
   - Automatic 6-grade color detection according to the national grading standard:
     - **A**: Red (ក្រហម)
     - **B**: Magenta (ផ្កាឈូក)
     - **C**: Dark Red (ក្រហមចាស់)
     - **D**: Green (បៃតង)
     - **E**: Blue (ខៀវ)
     - **F**: Black/Slate (ខ្មៅ)
   - Tesseract OCR backup whitelist fallback.

5. **Analytics & Stream Classification**:
   - Instant metrics: Total candidates found, Pass rate, Science Stream (`វិទ្យាសាស្រ្ត`) count, and Social Science Stream (`វិទ្យាសាស្រ្តសង្គម`) count.
   - Overall grade distribution breakdown (A through F).

6. **Full-Featured Data Table & Exports**:
   - Real-time in-table text filtering and stream tab switching.
   - Candidate inspection modal with certificate-style overview.
   - One-click **Export to CSV** (`utf-8-sig` encoding for flawless Khmer Unicode in Excel).
   - One-click **Export to Excel** (`.xlsx` formatted with two separate tabs for Science and Social Science).

---

## 🚀 How to Run

### Option 1: Double-Click
Double-click [`run.bat`](./run.bat).

### Option 2: Command Line
```bash
python run_app.py
```

Then open your browser at **[http://localhost:8000](http://localhost:8000)**.
