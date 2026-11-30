#!/usr/bin/env bash
# One click: serve the academy locally and open the browser.
set -euo pipefail
cd "$(dirname "$0")"
exec python3 scripts/serve.py "$@"
