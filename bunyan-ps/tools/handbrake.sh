#!/usr/bin/env bash
# Delivery copy with HandBrakeCLI: H.264 8-bit (plays everywhere), RF 18, preset slow, 60 fps, AAC 192k, web-optimised.
# Progress is kept in <OUT>.log. usage: tools/handbrake.sh IN OUT
set -euo pipefail
IN=$1; OUT=$2; LOG="$OUT.log"
HandBrakeCLI -i "$IN" -o "$OUT" -e x264 -q 18 --encoder-preset slow --encoder-profile high --encoder-level 4.2 \
  --cfr --rate 60 -E av_aac -B 192 --mixdown stereo --optimize > "$LOG" 2>&1 || { tail -20 "$LOG"; exit 1; }
ls -la "$OUT"
