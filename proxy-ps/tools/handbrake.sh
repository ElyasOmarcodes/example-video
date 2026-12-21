#!/usr/bin/env bash
# Delivery copy with HandBrakeCLI. Mode "much" (owner has time): x265 10-bit, RF 20, preset slower —
# no visible loss with the smallest file; "little": x265 8-bit, RF 21, slow. 30 fps constant, AAC 192k, web-optimised.
# Progress is always kept in <OUT>.log (the owner asks for it): `tail -c 200 out/<name>.mp4.log`.
# usage: tools/handbrake.sh IN OUT [much|little]
set -euo pipefail
IN=$1; OUT=$2; MODE=${3:-much}; LOG="$OUT.log"
if [ "$MODE" = much ]; then ENC=(-e x265_10bit -q 20 --encoder-preset slower); else ENC=(-e x265 -q 21 --encoder-preset slow); fi
HandBrakeCLI -i "$IN" -o "$OUT" "${ENC[@]}" \
  --cfr --rate 30 -E av_aac -B 192 --mixdown stereo --optimize > "$LOG" 2>&1 || { tail -20 "$LOG"; exit 1; }
grep -aE "Encode done" "$LOG" | tail -1
ls -la "$OUT"
