#!/usr/bin/env bash
# Puts the game (with Three.js, as for Android) into the Windows app. Then: cd tools/windows && npm install && npm run dist
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; W="$ROOT/tools/windows"
bash "$ROOT/tools/prepare_android.sh"
rm -rf "$W/www"; cp -r "$ROOT/android/app/src/main/assets/www" "$W/www"
