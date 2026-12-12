#!/usr/bin/env bash
# Build each tagged design iteration (iter/*) into app/dist/iterations/<slug>/
# so the current app can link to them. Run after `npm run build` in app/.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/app/dist/iterations"
mkdir -p "$OUT"
for tag in $(git -C "$ROOT" tag --list 'iter/*' | grep -v 'iter/1-original'); do
  slug="${tag#iter/}"
  tmp="$(mktemp -d)"
  git -C "$ROOT" archive "$tag" app engine | tar -x -C "$tmp"
  ln -s "$ROOT/app/node_modules" "$tmp/app/node_modules"
  cp "$tmp/engine/engine.js" "$tmp/app/src/lib/engine.js"
  (cd "$tmp/app" && npx vite build --outDir "$OUT/$slug" --emptyOutDir --logLevel error)
  name="$(git -C "$ROOT" tag -l --format='%(contents:subject)' "$tag")"
  [ -z "$name" ] && name="$slug"
  # A small bar so viewers can get back to the current version.
  python3 - "$OUT/$slug/index.html" "$slug" <<'PY'
import sys, html
p, slug = sys.argv[1], sys.argv[2]
label = html.escape(slug.split('-', 1)[1].replace('-', ' ').capitalize())
bar = ('<div style="position:fixed;left:12px;bottom:12px;z-index:9999;display:flex;gap:10px;align-items:center;'
       'background:#1f1f1f;color:#fff;font:13px/1.2 system-ui,sans-serif;padding:8px 12px;border-radius:999px;'
       'box-shadow:0 2px 8px rgb(0 0 0/.25)">'
       f'<span>Iteration: <b>{label}</b></span>'
       '<a href="../../index.html" style="color:#fff;text-decoration:underline">Back to current</a></div>')
s = open(p).read().replace('</body>', bar + '</body>')
open(p, 'w').write(s)
PY
  rm -rf "$tmp"
  echo "built $slug"
done
