#!/bin/bash
# Build the P8 release from the hub produced in chat: re-apply the P7 screening fixes (P8 blocks set aside), apply the P8 fixes,
# check syntax and the release gates (P7 and P8), then refresh the readable source in src/. Stops at the first failure.
# usage: bash tools/build.sh [input hub]        (default: in/ADH_PMIS_Hub_P8.html.txt)
# needs: ../pmis-hub-p7/tools (p7_fix.py, syncheck.py, p7_gates.py) and node for the syntax check and the library tests.
set -euo pipefail
P=$(cd "$(dirname "$0")/.." && pwd)          # this folder (src/, tools/, package/, in/, build/)
P7T=$(cd "$P/../pmis-hub-p7/tools" && pwd)
PY=${PY:-python3}
IN=$(cd "$(dirname "${1:-$P/in/ADH_PMIS_Hub_P8.html.txt}")" && pwd)/$(basename "${1:-$P/in/ADH_PMIS_Hub_P8.html.txt}")
OUT=$P/build/real/ADH_PMIS_Hub_P8.html
cd "$P"
mkdir -p build/real
"$PY" -I tools/p8_p7fix.py "$IN" build/step1_p7fixed.html "$P7T/p7_fix.py" | sed "s#$P/##"
"$PY" -I tools/p8_fix.py build/step1_p7fixed.html "$OUT" | sed "s#$P/##"
cp "$OUT" "$OUT.txt"
"$PY" -I "$P7T/syncheck.py" "$OUT" build/syncheck | tail -1
"$PY" -I "$P7T/p7_gates.py" "$IN" "$OUT"
"$PY" -I tools/p8_gates.py "$OUT" package
"$PY" -I tools/p8_split.py "$OUT" src
echo "built: build/real/ADH_PMIS_Hub_P8.html (+ .html.txt) · src/ refreshed"
