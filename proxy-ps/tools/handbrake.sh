#!/usr/bin/env bash
# Delivery copy with HandBrakeCLI. Mode "much" (owner has time): x265 10-bit, RF 20, preset slower —
# no visible loss with the smallest file; "little": x265 8-bit, RF 21, slow. 30 fps constant, AAC 192k, web-optimised.
# usage: tools/handbrake.sh IN OUT [much|little]
set -euo pipefail
IN=$1; OUT=$2; MODE=${3:-much}
if [ "$MODE" = much ]; then ENC=(-e x265_10bit -q 20 --encoder-preset slower); else ENC=(-e x265 -q 21 --encoder-preset slow); fi
HandBrakeCLI -i "$IN" -o "$OUT" "${ENC[@]}" \
  --cfr --rate 30 -E av_aac -B 192 --mixdown stereo --optimize 2>&1 | grep -E "Encode done|error|Error" || true
ls -la "$OUT"
