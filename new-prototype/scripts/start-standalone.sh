#!/bin/bash
# Starts the production build the way apps/web/Dockerfile does: the standalone server plus the static
# and public files that `next build` leaves out of the standalone folder.
set -euo pipefail
cd "$(dirname "$0")/../apps/web"

dist="${NEXT_DIST_DIR:-.next}"
standalone="$dist/standalone"
if [ ! -f "$standalone/apps/web/server.js" ]; then
  echo "No standalone build in apps/web/$standalone: run pnpm build first." >&2
  exit 1
fi

rm -rf "$standalone/apps/web/$dist/static" "$standalone/apps/web/public"
cp -R "$dist/static" "$standalone/apps/web/$dist/static"
cp -R public "$standalone/apps/web/public"
# The app's default media folder cannot be resolved from the standalone bundle: name it unless set.
# The server reads the copy of .env made at build time, not apps/web/.env.
if [ -z "${MEDIA_DIR:-}" ] && ! grep -Eq '^MEDIA_DIR=.+' "$standalone/apps/web/.env" 2>/dev/null; then
  export MEDIA_DIR="$PWD/media"
fi

cd "$standalone"
export NODE_ENV=production HOSTNAME="${BIND_ADDRESS:-0.0.0.0}" PORT="${PORT:-3000}"
exec node apps/web/server.js
