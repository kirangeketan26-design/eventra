"""Double-click Start Eventra.cmd to reopen this project's local website."""

import json
import shutil
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
HOME = "http://127.0.0.1:5173/"
API = "http://127.0.0.1:8000/"


def ready(url):
    try:
        with urlopen(url + "api/v1/health/", timeout=1) as response:
            return json.load(response).get("ready") is True
    except URLError, OSError, ValueError, AttributeError:
        return False


def wait_until_ready(process, address):
    for _ in range(45):
        if process.poll() is not None:
            raise RuntimeError(f"Could not start {address}. Check the error above.")
        if ready(address):
            return
        time.sleep(0.5)
    raise RuntimeError(f"Timed out waiting for {address}.")


def run():
    children = []
    try:
        if not ready(API):
            subprocess.run([sys.executable, "scripts/database.py"], cwd=ROOT, check=True)
            django = [sys.executable, "backend/manage.py"]
            subprocess.run([*django, "migrate"], cwd=ROOT, check=True)
            children.append(
                subprocess.Popen([*django, "runserver", "127.0.0.1:8000", "--noreload"], cwd=ROOT)
            )
            wait_until_ready(children[-1], API)
        if not ready(HOME):
            vite = ROOT / "frontend/node_modules/vite/bin/vite.js"
            children.append(
                subprocess.Popen([shutil.which("node") or "node", vite], cwd=ROOT / "frontend")
            )
            wait_until_ready(children[-1], HOME)
        print("Open", HOME)
        webbrowser.open(HOME)
        if children:
            print("Leave this window open. Press Ctrl+C here to stop the web servers.")
            while all(p.poll() is None for p in children):
                time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        # Never stop a server that was running before this launcher opened.
        for child in children:
            if child.poll() is None:
                child.terminate()
                child.wait()


if __name__ == "__main__":
    run()
