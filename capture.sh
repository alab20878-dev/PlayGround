#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${CAPTURE_URL:-}" || -z "${CAPTURE_DIR:-}" ]]; then
  echo 'Set CAPTURE_URL and CAPTURE_DIR.' >&2
  exit 1
fi
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

timed() {
  /usr/bin/time -p "$@"
}

timed mkdir -p "$CAPTURE_DIR"
timed node "$SCRIPT_DIR/capture.mjs"
