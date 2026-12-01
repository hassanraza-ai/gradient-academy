#!/usr/bin/env python3
"""Check every resource URL in the curriculum.

This is deliberately *not* part of the build: the app is offline-first and the
build must work with no network. Run it when you edit resources.

    python3 scripts/check_links.py            # human-readable report
    python3 scripts/check_links.py --json     # machine-readable
    python3 scripts/check_links.py --timeout 20

Exit codes:
    0  every URL answered with a 2xx/3xx, or was blocked by a bot wall
    1  at least one URL returned 4xx/5xx or failed to connect

A 403/429 is reported as BLOCKED instead of FAILED because several publishers
(YouTube, some university sites) reject non-browser clients. Those are printed
so a human can open them, and they do not fail a release on their own.
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "curriculum.yaml"
UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)
BLOCKED = {401, 403, 405, 429}


def urls(data: dict) -> list[tuple[str, str]]:
    seen: dict[str, set[str]] = {}
    for project in data["projects"]:
        for resource in project.get("resources") or []:
            seen.setdefault(resource["url"], set()).add(project["id"])
    return sorted((url, ", ".join(sorted(ids))) for url, ids in seen.items())


def fetch(url: str, timeout: float) -> tuple[str, int | str, str]:
    for attempt in range(3):
        result = _fetch_once(url, timeout)
        if result[1] != "ERR":
            return result
    return result


def _fetch_once(url: str, timeout: float) -> tuple[str, int | str, str]:
    request = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return url, response.status, response.geturl()
    except urllib.error.HTTPError as error:
        if error.code in (405, 501):
            return fetch_get(url, timeout)
        return url, error.code, str(error.reason)
    except Exception as error:  # noqa: BLE001 - network errors are the point
        return url, "ERR", f"{type(error).__name__}: {error}"


def fetch_get(url: str, timeout: float) -> tuple[str, int | str, str]:
    request = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*"})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return url, response.status, response.geturl()
    except urllib.error.HTTPError as error:
        return url, error.code, str(error.reason)
    except Exception as error:  # noqa: BLE001
        return url, "ERR", f"{type(error).__name__}: {error}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--timeout", type=float, default=15.0)
    parser.add_argument("--workers", type=int, default=8)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    data = yaml.safe_load(DATA.read_text())
    targets = urls(data)
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        results = list(pool.map(lambda item: fetch(item[0], args.timeout), targets))

    failed, blocked, ok = [], [], []
    for url, status, detail in results:
        if status == "ERR" or (isinstance(status, int) and status >= 400 and status not in BLOCKED):
            failed.append((url, status, detail))
        elif status in BLOCKED:
            blocked.append((url, status, detail))
        else:
            ok.append((url, status))

    if args.json:
        print(json.dumps({
            "total": len(targets),
            "ok": [{"url": u, "status": s} for u, s in ok],
            "blocked": [{"url": u, "status": s, "detail": d} for u, s, d in blocked],
            "failed": [{"url": u, "status": s, "detail": d} for u, s, d in failed],
        }, indent=2))
    else:
        for url, status, detail in failed:
            print(f"FAIL    {status}  {url}\n        {detail}")
        for url, status, detail in blocked:
            print(f"BLOCKED {status}  {url}\n        open it by hand: {detail}")
        print(f"\n{len(ok)} ok · {len(blocked)} blocked · {len(failed)} failed · {len(targets)} total")

    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
