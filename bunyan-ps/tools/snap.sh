#!/bin/bash
# snap.sh <name> <t,t,...> : snapshots -> one contact sheet in $OUT (3 columns)
cd "$(dirname "$0")/../film"; O=${OUT:-/tmp}; D=$(timeout 200 npx --yes hyperframes@0.10.40 snapshot --at "$2" 2>&1 | tee $O/snap_$1.log | grep -oE '/[^ ]*frame-00[^ ]*' | head -1 | xargs dirname)
grep -iE "error|warn" $O/snap_$1.log | head; mkdir -p $O/$1; rm -f $O/$1/*; N=$(echo "$2" | tr , '\n' | wc -l); i=0; for f in $(ls $D/frame-*.png | sort -V | head -$N); do cp $f $O/$1/$(printf %02d $i).png; i=$((i+1)); done
montage $O/$1/*.png -resize 660x -tile 3x -geometry +4+4 $O/$1.jpg 2>/dev/null || ffmpeg -v error -y -i $O/$1/%02d.png -vf "scale=660:-1,tile=3x$(( (N+2)/3 )):padding=4" -frames:v 1 $O/$1.jpg; ls $O/$1.jpg; rm -rf "$D"
