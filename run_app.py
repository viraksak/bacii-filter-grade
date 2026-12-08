import os
import sys
import webbrowser
import threading
import time
import socket
import subprocess

# Reconfigure standard output for UTF-8 compatibility on Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

# Ensure directory is on sys.path
BASE_DIR = (
    os.path.dirname(sys.executable)
    if getattr(sys, "frozen", False)
    else os.path.dirname(os.path.abspath(__file__))
)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

# Set TESSDATA_PREFIX to local tessdata
tessdata_dir = os.path.join(BASE_DIR, "tessdata")
if os.path.exists(tessdata_dir):
    os.environ["TESSDATA_PREFIX"] = tessdata_dir

SHARE = "--share" in sys.argv or os.environ.get("SHARE", "").strip() in {"1", "true", "yes"}
PORT = int(os.environ.get("PORT", "8000"))
HOST = "0.0.0.0" if SHARE else "127.0.0.1"


def lan_ip() -> str:
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.connect(("8.8.8.8", 80))
        ip = sock.getsockname()[0]
        sock.close()
        return ip
    except Exception:
        return "127.0.0.1"


def open_browser():
    time.sleep(1.5)
    url = f"http://127.0.0.1:{PORT}"
    try:
        print(f"\n>> Opening Bac ii filter by SAK in browser: {url}\n")
    except Exception:
        pass
    try:
        webbrowser.open(url)
    except Exception as e:
        print(f"Could not automatically open browser: {e}")


def free_port(port: int = 8000):
    """If port is occupied, automatically terminate the old process on Windows."""
    try:
        if sys.platform == "win32":
            out = subprocess.check_output("netstat -ano", shell=True).decode("utf-8", errors="ignore")
            for line in out.splitlines():
                if f":{port}" in line and "LISTENING" in line:
                    parts = line.strip().split()
                    pid = parts[-1]
                    if pid.isdigit() and int(pid) != os.getpid():
                        print(f">> Freeing port {port} from previous process (PID {pid})...")
                        subprocess.run(f"taskkill /F /PID {pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                        time.sleep(1)
    except Exception:
        pass


if __name__ == "__main__":
    free_port(PORT)
    import uvicorn
    from server import app
    threading.Thread(target=open_browser, daemon=True).start()
    print("=" * 65)
    print("  Bac ii filter Grade by SAK — Khmer Exam Result Table Extractor")
    print(f"  You:     http://127.0.0.1:{PORT}")
    if SHARE:
        ip = lan_ip()
        user = os.environ.get("APP_USER", "friend")
        password = os.environ.get("APP_PASSWORD", "")
        print(f"  Friend:  http://{ip}:{PORT}")
        if password:
            print(f"  Login:   user {user}  /  password {password}")
        print("  Keep this window open while your friend is using the app.")
        print("  Same Wi-Fi only. For a friend far away, use Cloudflare Tunnel (see README).")
        print("  If Windows Firewall asks, click Allow.")
    print("=" * 65)
    uvicorn.run(app, host=HOST, port=PORT, reload=False)
