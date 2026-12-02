#!/usr/bin/env bash
# Render the film with HyperFrames: the same engine (web/) driven through the hf-seek protocol, BeginFrame
# capture in chrome-headless-shell, parallel workers feeding ONE streaming encoder (one continuous pass).
# usage: tools/hf_render.sh <out.mp4> [duration] [offset]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${1:-renders/mansour_hf.mp4}; DUR=${2:-$(python3 -c "import json;print(round(json.load(open('data/cues.json'))['duration'],3))")}; OFF=${3:-0}
mkdir -p hf/assets
cp web/style.css web/bundle.js hf/
cp -r web/assets/fonts web/assets/brand hf/assets/
sed -i -E "s/data-duration=\"[0-9.]+\"/data-duration=\"$DUR\"/" hf/index.html
HS=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
[ -x "$HS" ] && export PUPPETEER_EXECUTABLE_PATH=$HS CHROME_PATH=$HS CHROME_BIN=$HS
cd hf && npx --yes hyperframes render . --variables "{\"offset\":$OFF}" --quality looks --crf 16 --workers 4 -o "../$OUT"
