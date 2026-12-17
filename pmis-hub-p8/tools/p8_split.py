"""Extract the P8 code from a hub file into readable files: p8.css, p8_layer.js, modules/recovery.js.
usage: python -I p8_split.py <hub.html> <outdir>      (the settings block with the Web App URL is never written)"""
import pathlib, re, sys
hub, outd = sys.argv[1:3]
s = pathlib.Path(hub).read_text(encoding='utf-8'); out = pathlib.Path(outd); (out / 'modules').mkdir(parents=True, exist_ok=True)
def put(rel, body):
    assert 'script.google.com' not in body and '/macros/s/' not in body, 'Web App URL found in ' + rel
    assert not re.search(r'(?m)^\s*API_URL\s*=', body), 'API_URL line found in ' + rel
    (out / rel).write_text(body, encoding='utf-8'); print('%-22s %8d bytes' % (rel, len(body.encode())))
m = re.search(r'<style id="p8-css">(.*?)</style>', s, re.S); assert m; put('p8.css', m.group(1))
i0 = s.find('/* ADH PMIS Hub Recovery layer 1.6'); assert i0 > 0; put('p8_layer.js', s[i0:s.find('</script>', i0)])
m = re.search(r'<script type="text/x-adh-module" data-mod="recovery"[^>]*>(.*?)</script>', s, re.S); assert m; put('modules/recovery.js', m.group(1))
