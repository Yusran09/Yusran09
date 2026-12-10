"""Extract the P7 code from a hub file into readable source files, for review and diff.
usage: python -I p7_split.py <hub.html> <outdir>
Writes p7.css, p7_layer.js and modules/<name>.js. The settings block (with the Web App URL) is never written."""
import pathlib, re, sys

MODS = ('cost', 'evm', 'ca', 'cashflow', 'change', 'risk', 'impact')
hub, outd = sys.argv[1:3]
s = pathlib.Path(hub).read_text(encoding='utf-8')
out = pathlib.Path(outd)
(out / 'modules').mkdir(parents=True, exist_ok=True)


def put(rel, body):
    assert 'script.google.com' not in body and '/macros/s/' not in body, 'Web App URL found in ' + rel
    assert not re.search(r'(?m)^API_URL\s*=', body), 'settings line found in ' + rel
    (out / rel).write_text(body.strip('\n') + '\n', encoding='utf-8')
    print('%-24s %7d bytes' % (rel, len(body.encode('utf-8'))))


m = re.search(r'<style id="p7-css">(.*?)</style>', s, re.S)
assert m, 'P7 stylesheet not found'
put('p7.css', m.group(1))

i0 = s.find('/* ADH PMIS Hub Cost & EVM layer')
assert i0 > 0, 'P7 layer script not found'
put('p7_layer.js', s[i0:s.find('</script>', i0)])

for name in MODS:
    m = re.search(r'<script type="text/x-adh-module" data-mod="%s"[^>]*>(.*?)</script>' % name, s, re.S)
    assert m, 'module not found: ' + name
    put('modules/%s.js' % name, m.group(1))
