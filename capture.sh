#!/usr/bin/env bash
set -e
mkdir -p screenshots
playwright-cli screenshot --filename=screenshots/linux.png >/dev/null 2>&1 || true
python3 - <<'PY'
from PIL import Image
im=Image.open('screenshots/linux.png').convert('RGB')
im.thumbnail((1280,1280))
im.save('screenshots/latest.jpg','JPEG',quality=82)
PY
