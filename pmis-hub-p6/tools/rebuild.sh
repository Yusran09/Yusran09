#!/bin/bash
# Assemble the design layer, build the hub and refresh the localhost test copy.
set -e
P=$(cd "$(dirname "$0")/.." && pwd)          # this folder (src/, tools/, in/, build/)
PY=${PY:-$P/../venv/bin/python}             # Python with Playwright (test copy step)
cd "$P/src"
python3 -I "$P/tools/dupnames.py" . _v2a.js _scene.js _v2b.js _v2c.js _v2d.js _v2f.js _v2g.js _v2h.js _v2e.js
cat _v2a.js _scene.js _v2b.js _v2c.js _v2d.js _v2f.js _v2g.js _v2h.js _v2e.js > v2.js
node --check v2.js
cd "$P"
python3 -I tools/p6_design_build.py in/ADH_PMIS_Hub_P6.html.txt build/real | tail -1 | cut -c1-170
"$PY" -I -c "import sys; sys.path.insert(0,'tools'); from p6_common import test_copy; test_copy('build/real/ADH_PMIS_Hub_P6.html','build/p6_v13_test.html')"
echo rebuilt
