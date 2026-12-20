#!/usr/bin/env python3
"""Start Art Exhibitor: the backend and the frontend together, stopped together with Ctrl+C.

    python3 start.py            # display only: everything stays on this computer
    python3 start.py --remote   # also open to phones on the same Wi-Fi, used as a remote

Uses only the standard library, so any Python 3 can run it. The backend runs with the
project's virtual environment when it finds one (art_exhibitor/ or backend/art_exhibitor/).
"""
import argparse
import ipaddress
import os
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
import urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(ROOT, "backend")
FRONTEND_DIR = os.path.join(ROOT, "frontend")
BACKEND_PORT = 5001
FRONTEND_PORT = 3000
VENV_DIRS = ["art_exhibitor", "backend/art_exhibitor", ".venv", "backend/.venv", "venv", "backend/venv"]
IS_WINDOWS = os.name == "nt"
# Create React App's last line once the page is built (or failed to build).
FRONTEND_BUILT = ("webpack compiled", "Failed to compile")
# Create React App explains that HOST is set, which the launcher does on purpose.
FRONTEND_NOISE = ("Attempting to bind to HOST", "If this was unintentional, check that you haven't",
                  "cra.link/advanced-config")
COLOR = sys.stdout.isatty() and not IS_WINDOWS


def paint(text, code):
    return f"\033[{code}m{text}\033[0m" if COLOR else text


def fail(message):
    print(paint(f"Can't start: {message}", "31"), file=sys.stderr)
    sys.exit(1)


# ---- setup checks --------------------------------------------------------------------

def backend_python():
    """The Python of the project's virtual environment, else the active one."""
    if os.getenv("VIRTUAL_ENV"):
        candidates = [os.environ["VIRTUAL_ENV"]] + VENV_DIRS
    else:
        candidates = VENV_DIRS
    for venv in candidates:
        path = os.path.join(ROOT, venv, "Scripts" if IS_WINDOWS else "bin", "python.exe" if IS_WINDOWS else "python")
        if os.path.isfile(path):
            return path
    return sys.executable


def check_setup(python):
    try:
        subprocess.run([python, "-c", "import flask, flask_cors, dotenv"], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except (OSError, subprocess.CalledProcessError):
        fail(f"the backend's packages aren't installed for {python}.\n"
             "Create the virtual environment and install them as described in the README "
             "(pip install -r backend/requirements.txt).")
    npm = shutil.which("npm")
    if not npm:
        fail("npm wasn't found. Install Node.js (see the README).")
    if not os.path.isdir(os.path.join(FRONTEND_DIR, "node_modules")):
        fail("the frontend's packages aren't installed. Run: cd frontend && npm install")
    for name, port in (("backend", BACKEND_PORT), ("frontend", FRONTEND_PORT)):
        if port_open(port):
            fail(f"port {port}, used by the {name}, is already taken. "
                 "Is Art Exhibitor already running in another terminal?")
    return npm


def port_open(port, host="127.0.0.1"):
    try:
        with socket.create_connection((host, port), timeout=0.5):
            return True
    except OSError:
        return False


def lan_ip():
    """This computer's address on the local network, or None if it isn't on one."""
    candidates = []
    try:
        # Asks the OS which interface would reach the internet; sends nothing.
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1", 80))
            candidates.append(s.getsockname()[0])
    except OSError:
        pass
    try:
        candidates += socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        pass
    usable = []
    for ip in candidates:
        address = ipaddress.ip_address(ip)
        if address.is_private and not address.is_loopback and not address.is_link_local:
            usable.append(ip)
    # With a VPN on, the route to the internet gives the VPN's address (usually 10.x),
    # which phones can't reach: prefer a typical home network address when there is one.
    usable.sort(key=lambda ip: not ip.startswith("192.168."))
    return usable[0] if usable else None


# ---- running the two servers ---------------------------------------------------------

def start(name, command, cwd, env, color, on_line=None, hide=()):
    kwargs = {}
    if IS_WINDOWS:
        kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
    else:
        kwargs["start_new_session"] = True  # own process group: Ctrl+C is handled here
    process = subprocess.Popen(command, cwd=cwd, env=env, stdin=subprocess.DEVNULL,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                               text=True, encoding="utf-8", errors="replace", bufsize=1, **kwargs)
    prefix = paint(f"{name:>8} │ ", color)

    def relay():
        for line in process.stdout:
            if on_line:
                on_line(line)
            if any(text in line for text in hide):
                continue
            sys.stdout.write(prefix + line)
            sys.stdout.flush()

    threading.Thread(target=relay, daemon=True).start()
    return process


def stop(process):
    """Stops a server and everything it started (npm runs node underneath)."""
    if process.poll() is not None:
        return
    try:
        if IS_WINDOWS:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(process.pid)],
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            os.killpg(process.pid, signal.SIGTERM)
        process.wait(timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        try:
            if not IS_WINDOWS:
                os.killpg(process.pid, signal.SIGKILL)
            process.kill()
        except OSError:
            pass


def backend_ready():
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{BACKEND_PORT}/api/", timeout=1) as response:
            return response.status == 200
    except OSError:
        return False


def print_qr(python, url):
    """Prints a QR code of the address, if the qrcode package is installed."""
    script = ("import sys, qrcode\n"
              "qr = qrcode.QRCode(border=2)\n"
              "qr.add_data(sys.argv[1])\n"
              "qr.print_ascii(invert=True)\n")
    result = subprocess.run([python, "-c", script, url], capture_output=True, text=True, encoding="utf-8")
    if result.returncode == 0:
        print(result.stdout, end="")
    else:
        print("  (Install the qrcode package to see a QR code here: pip install -r backend/requirements.txt)")


def print_banner(remote, ip, python):
    line = paint("─" * 60, "2")
    print(line)
    print(paint("Art Exhibitor is running.", "1"))
    print(f"  On this computer:  {paint(f'http://localhost:{FRONTEND_PORT}', '36')}")
    if remote and ip:
        phone_url = f"http://{ip}:{FRONTEND_PORT}"
        print(f"  On your phone:     {paint(phone_url, '36')}  (same Wi-Fi)")
        print_qr(python, phone_url)
        print("  There's no login: anyone on this network can change the setup.")
    elif remote:
        print(paint("  This computer doesn't seem to be on a local network, so phones can't reach it.", "33"))
    print("  Press Ctrl+C to stop.")
    print(line)


def interrupt(_signum, _frame):
    raise KeyboardInterrupt


def main():
    parser = argparse.ArgumentParser(description="Start the Art Exhibitor backend and frontend together.")
    parser.add_argument("--remote", action="store_true",
                        help="also let phones on the same Wi-Fi open the app and use it as a remote")
    args = parser.parse_args()

    python = backend_python()
    npm = check_setup(python)
    ip = lan_ip() if args.remote else None

    backend_env = dict(os.environ, PYTHONUNBUFFERED="1")
    frontend_env = dict(os.environ, HOST="0.0.0.0" if args.remote else "127.0.0.1",
                        NODE_OPTIONS=(os.getenv("NODE_OPTIONS", "") + " --no-deprecation").strip())
    if args.remote:
        backend_env["ART_EXHIBITOR_REMOTE"] = "1"

    # Ctrl+C and a plain kill both end in the cleanup below.
    signal.signal(signal.SIGTERM, interrupt)

    print(f"Starting Art Exhibitor ({'with remote' if args.remote else 'display only'})…")
    processes = {}
    exit_code = 0
    try:
        processes["backend"] = start("backend", [python, "-m", "src.application.app"], BACKEND_DIR, backend_env, "35")
        frontend_built = threading.Event()
        processes["frontend"] = start(
            "frontend", [npm, "start"], FRONTEND_DIR, frontend_env, "34",
            on_line=lambda line: any(text in line for text in FRONTEND_BUILT) and frontend_built.set(),
            hide=FRONTEND_NOISE)

        announced = False
        while True:
            for name, process in processes.items():
                if process.poll() is not None:
                    print(paint(f"The {name} stopped (exit code {process.returncode}), "
                                "so Art Exhibitor is shutting down. See its messages above.", "31"))
                    exit_code = process.returncode or 1
                    return exit_code
            if not announced and frontend_built.is_set() and backend_ready():
                print_banner(args.remote, ip, python)
                announced = True
            time.sleep(0.5)
    except KeyboardInterrupt:
        print("\nStopping Art Exhibitor…")
        return exit_code
    finally:
        for process in processes.values():
            stop(process)


if __name__ == "__main__":
    sys.exit(main())
