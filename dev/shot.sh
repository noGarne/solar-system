#!/usr/bin/env bash
# Capture a rendered frame from the probe page.
#
# Headless Chrome's compositor does not capture WebGL canvases, so probe.html
# reads the framebuffer back with readPixels and embeds it as a data URL; this
# script pulls that out of the DOM. Requires `pnpm dev` to be running.
#
# Usage: dev/shot.sh <output.png> [query string]
#   e.g. dev/shot.sh /tmp/jupiter.png "days=200&cam=0,40,90&look=0,0,0"
set -euo pipefail

OUT="${1:?usage: shot.sh <output.png> [query]}"
QUERY="${2:-}"
URL="http://localhost:5173/dev/probe.html"
[ -n "$QUERY" ] && URL="$URL?$QUERY"

DOM=$(mktemp /tmp/probe-dom.XXXXXX.html)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --window-size=1200,760 --virtual-time-budget=10000 \
  --dump-dom "$URL" 2>/dev/null > "$DOM"

grep -o "<title>[^<]*</title>" "$DOM" || echo "(no title)"

python3 - "$DOM" "$OUT" <<'PY'
import sys, re, base64
dom, out = sys.argv[1], sys.argv[2]
html = open(dom, encoding='utf-8', errors='replace').read()
m = re.search(r'data:image/png;base64,([A-Za-z0-9+/=]+)', html)
if not m:
    print('NO_IMAGE_IN_DOM'); sys.exit(1)
open(out, 'wb').write(base64.b64decode(m.group(1)))
print('WROTE', out)
PY
rm -f "$DOM"
