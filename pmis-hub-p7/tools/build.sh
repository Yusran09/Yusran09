#!/bin/bash
# Build the P7 release from the hub produced in chat: apply the screening fixes, check syntax and the release gates,
# then refresh the readable source in src/. Stops at the first failure.
# usage: bash tools/build.sh [input hub]        (default: in/ADH_PMIS_Hub_P7.html.txt)
set -euo pipefail
P=$(cd "$(dirname "$0")/.." && pwd)          # this folder (src/, tools/, in/, build/)
PY=${PY:-python3}
IN=$(cd "$(dirname "${1:-$P/in/ADH_PMIS_Hub_P7.html.txt}")" && pwd)/$(basename "${1:-$P/in/ADH_PMIS_Hub_P7.html.txt}")
OUT=$P/build/real/ADH_PMIS_Hub_P7.html
cd "$P"
mkdir -p build/real
"$PY" -I tools/p7_fix.py "$IN" "$OUT" | sed "s#$P/##"
cp "$OUT" "$OUT.txt"
"$PY" -I tools/syncheck.py "$OUT" build/syncheck | tail -1
"$PY" -I tools/p7_gates.py "$IN" "$OUT"
"$PY" -I tools/p7_split.py "$OUT" src
echo "built: build/real/ADH_PMIS_Hub_P7.html (+ .html.txt) · src/ refreshed"
