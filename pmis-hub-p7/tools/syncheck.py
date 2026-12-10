"""Write every executable script block (and x-adh-module) of a hub to files and run node --check on each.
usage: python -I syncheck.py <hub.html> <outdir>        (node from $NODE, else from PATH)
Exit code 1 when any block fails."""
import os, re, shutil, subprocess, sys, pathlib
hub, outd = sys.argv[1:3]
NODE = os.environ.get('NODE') or shutil.which('node') or 'node'
s = open(hub, encoding='utf-8').read(); out = pathlib.Path(outd); out.mkdir(parents=True, exist_ok=True)
bad = 0
for i, m in enumerate(re.finditer(r'<script(\s[^>]*)?>(.*?)</script>', s, re.S)):
    attr, body = m.group(1) or '', m.group(2)
    if 'text/plain' in attr or 'json' in attr: continue
    mod = re.search(r'data-mod="([^"]+)"', attr)
    name = 'b%02d_%s.js' % (i, mod.group(1) if mod else 'main')
    p = out / name
    p.write_text('(async function(){\n' + body + '\n})();' if mod else body, encoding='utf-8')
    r = subprocess.run([NODE, '--check', str(p)], capture_output=True, text=True)
    if r.returncode: bad += 1; print('SYNTAX', name, r.stderr[:600])
print('checked; bad =', bad)
sys.exit(1 if bad else 0)
