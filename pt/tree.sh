#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
stage=$(mktemp -d "$PWD/dist/tree.XXXXXX")
git archive DT-1.17 | tar -x -C "$stage"
if [[ $1 == pt ]]; then python3 pt/localize.py "$stage"; fi
echo "$stage"
