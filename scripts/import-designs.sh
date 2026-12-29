#!/bin/bash
# Makes the web copies of the print files in design/ (Mac only: uses sips, and pdftoppm from poppler).
#   design/A3/1.png ...  design/A4.pdf  design/a6.zip   ->   assets/posters/a3-01.jpg ...
# Only designs with a line in app/data/demo/designs.ts are made. Add the line first, then run:
# npm run import-designs. Delete a picture to have it made again.
set -euo pipefail
shopt -s nullglob
cd "$(dirname "$0")/.."
out=assets/posters
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$out/small" "$work/a4" "$work/a6"
grep -oE "a(3|4)-[0-9]{2}|a6-[0-9]{3}" app/data/demo/designs.ts | sort -u >"$work/listed"

# Usage: web_copy <file> <name>. Cuts the picture to the A-size shape around its middle.
web_copy() {
  grep -qx "$2" "$work/listed" && [ ! -f "$out/$2.jpg" ] || return 0
  local w h cw ch
  w=$(sips -g pixelWidth "$1" | awk '/pixelWidth/{print $2}')
  h=$(sips -g pixelHeight "$1" | awk '/pixelHeight/{print $2}')
  # Pages of the PDF can have a thin dark line along an edge
  case $2 in a4-*) w=$((w * 98 / 100)); h=$((h * 98 / 100)) ;; esac
  ch=$((w * 297 / 210)); cw=$w
  if [ "$ch" -gt "$h" ]; then ch=$h; cw=$((h * 210 / 297)); fi
  sips -c "$ch" "$cw" "$1" --out "$work/$2.png" >/dev/null
  sips -s format jpeg -s formatOptions 62 -z 1061 750 "$work/$2.png" --out "$out/$2.jpg" >/dev/null
  sips -s format jpeg -s formatOptions 60 -z 566 400 "$work/$2.png" --out "$out/small/$2.jpg" >/dev/null
  rm "$work/$2.png"
}
export -f web_copy
export out work

# The names of listed designs that have no picture yet, for one size, as plain numbers
missing() {
  { grep "^$1-" "$work/listed" || true; } | while read -r name; do
    [ -f "$out/$name.jpg" ] || echo $((10#${name#*-}))
  done
}
missing a4 | xargs -P 4 -I{} pdftoppm -r 115 -png -f {} -l {} design/A4.pdf "$work/a4/p"
missing a6 | sed 's/$/.png/' | xargs -P 4 -n 25 unzip -q -o -d "$work/a6" design/a6.zip
{
  for f in design/A3/*.png; do n=$(basename "$f" .png); [ "$n" -gt 0 ] 2>/dev/null && printf '%s a3-%02d\n' "$f" "$n"; done
  for f in "$work"/a4/*.png; do n=$(basename "$f" .png); printf '%s a4-%s\n' "$f" "${n#p-}"; done
  for f in "$work"/a6/*.png; do n=$(basename "$f" .png); [ "$n" -gt 0 ] 2>/dev/null && printf '%s a6-%03d\n' "$f" "$n"; done
  true
} | xargs -P 4 -L 1 bash -c 'web_copy "$1" "$2"' _
echo "Made $(ls "$out"/*.jpg | wc -l | tr -d ' ') pictures are in $out"
