#!/bin/sh
# Fetches the two open fonts of the promo pictures (Shrikhand and Fredoka, both under the Open
# Font License) from Google Fonts into tools/promo/.cache/fonts. Asked without a browser's name,
# Google Fonts answers with TrueType files, which is what kit.cjs loads.
set -e
dir="$(dirname "$0")/.cache/fonts"
mkdir -p "$dir"
get() { curl -fsS "https://fonts.googleapis.com/css2?family=$1" | grep -o 'https://[^)]*'; }
curl -fsS -o "$dir/Shrikhand.ttf" "$(get Shrikhand)"
for w in 400 500 600 700; do
  curl -fsS -o "$dir/Fredoka-$w.ttf" "$(get "Fredoka:wght@$w")"
done
ls -l "$dir"
