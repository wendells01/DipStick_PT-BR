#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node --test pt/test-dfu.mjs
mkdir -p dist/site/installer
cp -R pt/installer/. dist/site/installer/
cp dist/lite/H.bin dist/pt/H4.bin dist/site/installer/
cp pt/index.html dist/site/
touch dist/site/.nojekyll
