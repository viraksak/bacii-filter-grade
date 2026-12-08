import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
APP_NAME = "BacII-Filter-Grade"
DIST_DIR = os.path.join(ROOT, "dist", APP_NAME)
ZIP_PATH = os.path.join(ROOT, "dist", "BacII-Filter-Grade-by-SAK.zip")
TESS_SRC = r"C:\Program Files\Tesseract-OCR"


EXCLUDES = [
    "torch",
    "torchvision",
    "torchaudio",
    "tensorflow",
    "keras",
    "onnxruntime",
    "scipy",
    "matplotlib",
    "IPython",
    "notebook",
    "jupyter",
    "jupyter_core",
    "jupyter_client",
    "pytest",
    "tkinter",
    "PyQt5",
    "PyQt6",
    "PySide2",
    "PySide6",
    "playwright",
    "selenium",
]


def main():
    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onedir",
        "--console",
        "--name",
        APP_NAME,
        "--icon",
        os.path.join(ROOT, "static", "favicon.ico"),
        "--collect-all",
        "uvicorn",
        "--collect-all",
        "fastapi",
        "--collect-all",
        "starlette",
        "--hidden-import",
        "fitz",
        "--hidden-import",
        "cv2",
        "--hidden-import",
        "pytesseract",
        "--hidden-import",
        "openpyxl",
        "--hidden-import",
        "pandas",
        "--hidden-import",
        "httpx",
        "--hidden-import",
        "multipart",
        "--hidden-import",
        "core",
    ]
    for mod in EXCLUDES:
        cmd.extend(["--exclude-module", mod])
    cmd.append(os.path.join(ROOT, "run_app.py"))
    print("Running PyInstaller...")
    subprocess.check_call(cmd, cwd=ROOT)

    # Copy static and tessdata next to the exe
    for folder in ("static", "tessdata"):
        src = os.path.join(ROOT, folder)
        dst = os.path.join(DIST_DIR, folder)
        if os.path.exists(dst):
            shutil.rmtree(dst)
        shutil.copytree(src, dst)
        print(f"Copied {folder}/ -> {dst}")

    # Copy portable tesseract.exe and its DLLs
    tess_dst = os.path.join(DIST_DIR, "tesseract")
    os.makedirs(tess_dst, exist_ok=True)
    if os.path.isdir(TESS_SRC):
        copied = 0
        for fname in os.listdir(TESS_SRC):
            if fname.lower().endswith((".exe", ".dll")):
                shutil.copy2(os.path.join(TESS_SRC, fname), os.path.join(tess_dst, fname))
                copied += 1
        print(f"Copied {copied} Tesseract binary/DLL files -> {tess_dst}")
    else:
        print(f"WARNING: {TESS_SRC} not found; tesseract/ will be empty.")

    os.makedirs(os.path.join(DIST_DIR, "uploads"), exist_ok=True)
    os.makedirs(os.path.join(DIST_DIR, "exports"), exist_ok=True)

    # Package as a shareable zip
    if os.path.exists(ZIP_PATH):
        os.remove(ZIP_PATH)
    shutil.make_archive(ZIP_PATH[:-4], "zip", os.path.join(ROOT, "dist"), APP_NAME)
    size_mb = os.path.getsize(ZIP_PATH) / (1024 * 1024)
    print(f"\nDONE! Portable app: {DIST_DIR}")
    print(f"Shareable ZIP: {ZIP_PATH} ({size_mb:.1f} MB)")


if __name__ == "__main__":
    main()
