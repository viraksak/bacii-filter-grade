import os
import sys
import webbrowser
import threading
import time

# Reconfigure standard output for UTF-8 compatibility on Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

# Ensure directory is on sys.path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

# Set TESSDATA_PREFIX to local tessdata
tessdata_dir = os.path.join(BASE_DIR, "tessdata")
if os.path.exists(tessdata_dir):
    os.environ["TESSDATA_PREFIX"] = tessdata_dir

def open_browser():
    time.sleep(1.5)
    url = "http://127.0.0.1:8000"
    try:
        print(f"\n>> Opening Bac ii filter by SAK in browser: {url}\n")
    except Exception:
        pass
    try:
        webbrowser.open(url)
    except Exception as e:
        print(f"Could not automatically open browser: {e}")

import socket
import subprocess

def free_port(port: int = 8000):
    """If port is occupied, automatically terminate the old process on Windows."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(0.5)
            if s.connect_ex(("127.0.0.1", port)) == 0:
                if sys.platform == "win32":
                    cmd = f'for /f "tokens=5" %a in (\'netstat -aon ^| findstr ":{port} " ^| findstr "LISTENING"\') do taskkill /F /PID %a'
                    subprocess.run(cmd, shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    time.sleep(1)
    except Exception:
        pass

if __name__ == "__main__":
    free_port(8000)
    import uvicorn
    threading.Thread(target=open_browser, daemon=True).start()
    print("=" * 65)
    print("  Bac ii filter by SAK — Khmer Exam Result Table Extractor Web App")
    print("  URL: http://127.0.0.1:8000")
    print("=" * 65)
    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=False)
