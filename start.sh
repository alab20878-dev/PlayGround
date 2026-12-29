#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT

timed() {
  /usr/bin/time -p "$@"
}

timed npm install --ignore-scripts --no-audit --no-fund
timed npm run build

timed mkdir -p /home/runner/work/_temp/omgithub-web
timed node -e 'const fs=require("node:fs"); const p="/home/runner/work/PlayGround/PlayGround"; fs.writeFileSync("/home/runner/work/_temp/omgithub-web/deployment-output.json", JSON.stringify({project:p,directory:p+"/dist"})+"\n")'

cd "$PROJECT_DIR/dist"
timed env PORT="$PORT" node ../server.js
