#!/bin/bash
# Build the 1.7 release: add the 3D model page and the section buttons to the P8 hub, then check syntax and the release gates (1.7, P7, P8).
# Stops at the first failure.
# usage: bash tools/build.sh [input hub]        (default: in/ADH_PMIS_Hub_P8.html.txt, else the build of ../pmis-hub-p8)
# needs: python3 ($PY), node ($NODE) and esbuild ($ESBUILD), else each from PATH.
set -euo pipefail
P=$(cd "$(dirname "$0")/.." && pwd)          # this folder (src/, tools/, in/, build/)
P7T=$P/../pmis-hub-p7/tools
P8=$P/../pmis-hub-p8
PY=${PY:-python3}
IN=${1:-$P/in/ADH_PMIS_Hub_P8.html.txt}
[ -f "$IN" ] || IN=$P8/build/real/ADH_PMIS_Hub_P8.html
[ -f "$IN" ] || { echo "input hub not found: copy ADH_PMIS_Hub_P8.html.txt to in/"; exit 1; }
IN=$(cd "$(dirname "$IN")" && pwd)/$(basename "$IN")
OUT=$P/build/ADH_PMIS_Hub_3D.html
cd "$P"
mkdir -p build
"$PY" -I tools/d3_build.py "$IN" "$OUT"
"$PY" -I "$P7T/syncheck.py" "$OUT" build/syncheck | tail -1
"$PY" -I tools/d3_gates.py "$IN" "$OUT"
# the P7 and P8 gates read the code of their own layers: run them on a build that keeps those layers readable
"$PY" -I tools/d3_build.py "$IN" build/readable.html --no-pack >/dev/null
# (its size does not count: the released file was checked above)
r=$("$PY" -I "$P7T/p7_gates.py" "$IN" build/readable.html || true)
echo "$r" | grep -v -e '^FAIL size under 1000 KB' -e '^gates failed'
if echo "$r" | grep '^FAIL' | grep -qv '^FAIL size under 1000 KB'; then exit 1; fi
"$PY" -I "$P8/tools/p8_gates.py" build/readable.html "$P8/package"
cp "$OUT" "$OUT.txt"
echo "built: build/ADH_PMIS_Hub_3D.html (+ .html.txt)"
