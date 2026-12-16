#!/bin/bash
# Creates the local .env files from their committed .env.example templates; an existing file is never touched.
set -euo pipefail
cd "$(dirname "$0")/.."

for example in apps/*/.env.example packages/*/.env.example; do
  [ -f "$example" ] || continue
  target="${example%.example}"
  if [ -e "$target" ]; then
    echo "Skipped $target (already exists)"
  else
    cp "$example" "$target"
    echo "Created $target"
  fi
done
