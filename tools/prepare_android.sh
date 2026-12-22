#!/usr/bin/env bash
# Copies the game into the Android project and vendors Three.js r160 so the APK runs fully offline.
# Usage (from the project root):  bash tools/prepare_android.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WWW="$ROOT/android/app/src/main/assets/www"
rm -rf "$WWW" && mkdir -p "$WWW/vendor"
cp "$ROOT/index.html" "$WWW/"
cp -r "$ROOT/js" "$ROOT/assets" "$WWW/"
# Three.js (MIT) from npm
TMP="$(mktemp -d)"
( cd "$TMP" && npm pack three@0.160.0 >/dev/null && tar -xzf three-0.160.0.tgz )
mkdir -p "$WWW/vendor/three/build" "$WWW/vendor/three/examples/jsm"
cp "$TMP/package/build/three.module.js" "$WWW/vendor/three/build/"
for d in loaders objects utils postprocessing shaders math geometries; do cp -r "$TMP/package/examples/jsm/$d" "$WWW/vendor/three/examples/jsm/"; done
mkdir -p "$WWW/vendor/three/examples/jsm/libs" && cp "$TMP/package/examples/jsm/libs/meshopt_decoder.module.js" "$WWW/vendor/three/examples/jsm/libs/" # car models are meshopt-compressed
cp "$TMP/package/LICENSE" "$WWW/vendor/three/LICENSE"
rm -rf "$TMP"
# point the import map at the local copy
sed -i.bak \
  -e 's#https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js#./vendor/three/build/three.module.js#' \
  -e 's#https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/#./vendor/three/examples/jsm/#' \
  "$WWW/index.html" && rm "$WWW/index.html.bak"
# Google Fonts are optional: the UI falls back to system fonts offline
echo "Android assets ready in $WWW"
