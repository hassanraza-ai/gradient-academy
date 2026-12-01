#!/usr/bin/env python3
"""
Run the browser end-to-end test in headless Chrome.

No Playwright, no npm install. The harness page drives the real index.html in
an iframe, then prints RESULT: PASS. This script serves the repo, runs Chrome
with --dump-dom, and checks that line.

    python3 scripts/e2e.py

Exits 0 on pass, 1 on fail, 0 with a skip message if Chrome is not installed.
"""

from __future__ import annotations

import http.server
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CANDIDATES = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        pass


def free_port(start: int = 8877) -> int:
    for port in range(start, start + 60):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            try:
                probe.bind(("127.0.0.1", port))
            except OSError:
                continue
            return port
    raise SystemExit("no free port")


def main() -> int:
    chrome = next((path for name in CANDIDATES if (path := shutil.which(name))), None)
    if chrome is None:
        print("skip: no Chrome/Chromium found; browser E2E not run")
        return 0
    if not (ROOT / "index.html").exists():
        print("error: index.html missing; run python3 scripts/build.py", file=sys.stderr)
        return 1

    port = free_port()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    url = f"http://127.0.0.1:{port}/tests/browser-e2e.html"
    print(f"browser e2e → {url}")
    try:
        with tempfile.TemporaryDirectory(prefix="ga-e2e-") as profile:
            proc = subprocess.run(
                [
                    chrome,
                    "--headless=new",
                    "--disable-gpu",
                    "--no-sandbox",
                    "--hide-scrollbars",
                    "--user-data-dir=" + profile,
                    "--window-size=1100,900",
                    "--virtual-time-budget=20000",
                    "--dump-dom",
                    url,
                ],
                capture_output=True,
                text=True,
                timeout=90,
            )
    except subprocess.TimeoutExpired:
        print("error: Chrome timed out", file=sys.stderr)
        server.shutdown()
        return 1
    finally:
        server.shutdown()

    dom = proc.stdout
    if "<title>E2E PASS</title>" in dom:
        print("browser e2e passed: pledge → timer → tasks → sign-off → reload → journal")
        return 0

    print("browser e2e FAILED", file=sys.stderr)
    for line in dom.splitlines():
        if any(marker in line for marker in ("RESULT:", "ok   ", "Error", "error")):
            print("  " + line.strip(), file=sys.stderr)
    if proc.stderr:
        tail = [line for line in proc.stderr.splitlines() if "ERROR" in line][-5:]
        for line in tail:
            print("  chrome: " + line.strip(), file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
