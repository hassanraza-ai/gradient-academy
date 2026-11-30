#!/usr/bin/env python3
"""
Serve Gradient Academy on localhost and open it.

The app works from file:// too, but a localhost origin gives every learner a
stable localStorage bucket, which survives moves and browser restarts more
reliably. Stdlib only; nothing is installed and nothing leaves the machine.

    python3 scripts/serve.py            # port 8765, opens a browser
    python3 scripts/serve.py --port 9000 --no-open
"""

from __future__ import annotations

import argparse
import http.server
import socket
import threading
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):  # keep the terminal quiet
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def free_port(start: int, tries: int = 50) -> int:
    for port in range(start, start + tries):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            try:
                probe.bind(("127.0.0.1", port))
            except OSError:
                continue
            return port
    raise SystemExit(f"no free port in {start}-{start + tries - 1}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Serve the academy locally.")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()

    if not (ROOT / "index.html").exists():
        raise SystemExit("index.html is missing; run python3 scripts/build.py")

    port = free_port(args.port)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    url = f"http://127.0.0.1:{port}/index.html"
    print(f"Gradient Academy → {url}")
    print("Press Ctrl+C to stop. Progress stays in this browser.")

    if not args.no_open:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
