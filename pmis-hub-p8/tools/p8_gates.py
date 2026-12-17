"""Release gates for the P8 hub, on top of p7_gates.py (settings block, size, P7 code). One line per gate; exit 1 when any fails.
usage: python -I p8_gates.py <built hub> [P8_Recovery package folder]
With the package folder, the recovery_calc library in the hub must be the package library, byte for byte, and its unit tests
must pass on the copy taken from the hub (node from $NODE, else from PATH)."""
import collections, os, pathlib, re, shutil, subprocess, sys, tempfile

out = sys.argv[1]; pkg = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
b = open(out, encoding='utf-8').read()
FAILS = []


def gate(name, ok, info=''):
    print('%-4s %s%s' % ('PASS' if ok else 'FAIL', name, (' – ' + info) if info else ''))
    if not ok: FAILS.append(name)


# 1. the page is wired: menu entry, page module, report pack
nav = re.search(r'\["recovery",\s*"recovery",\s*"Recovery plan",\s*"Recovery Plan"\]', b)
mod = re.findall(r'<script type="text/x-adh-module" data-mod="recovery"[^>]*>(.*?)</script>', b, re.S)
gate('Recovery plan page wired (menu entry, page module, report pack)', bool(nav) and len(mod) == 1 and "id: 'p8-recovery'" in b)

# 2. P8 code: kit tokens only, no colour literals
root = re.search(r'<style>(:root\{.*?)</style>', b, re.S).group(1)
defined = set(re.findall(r'(--[a-z0-9-]+)\s*:', root))
css = re.search(r'<style id="p8-css">(.*?)</style>', b, re.S).group(1)
i0 = b.find('<script>/* ADH PMIS Hub Recovery layer 1.6'); layer = b[i0:b.find('</script>', i0)]
e0 = layer.find('/* ADH PMIS Hub · Recovery Plan engine')
gate('Recovery layer found (library, engine, core)', i0 > 0 and e0 > 0)
lib, own = layer[:e0], layer[e0:]
code = css + own + (mod[0] if mod else '')
missing = sorted(set(re.findall(r'var\((--[a-z0-9-]+)', code)) - defined)
gate('every token P8 uses is defined', not missing, ', '.join(missing))
fb = re.findall(r'var\(--[a-z0-9-]+,', css)
gate('no fallback values on P8 tokens', not fb, str(fb[:5]))
lit = collections.Counter(re.findall(r'#[0-9A-Fa-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)', code))
gate('no colour literals in P8 code', not lit, str(lit.most_common(5)))
px = re.findall(r'(?:border-radius|font):[^;}]*\b\d+px', css)
gate('no fixed radius or font sizes in P8 styles', not px, str(px[:4]))

# 3. wording that reaches the screen: string literals of the engine, core and page (comments removed; the library is checked as delivered)
def strip(t):
    t = re.sub(r'/\*.*?\*/', ' ', t, flags=re.S)
    return re.sub(r'(?m)(^|[\s;{}(,])//[^\n]*', r'\1', t)


strs = [x or y or z for x, y, z in re.findall(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`", strip(own + (mod[0] if mod else '')))]
def hits(rx, allow=()):
    c = collections.Counter()
    for s in strs:
        if s in allow: continue
        for m in re.finditer(rx, s): c[m.group(0)] += 1
    return c
KEYS = ('MOD-16', 'MOD-17', 'CF-07', 'INDICATIVE (P1)')        # permission keys, a parameter key and the stored norm basis value – never shown
ph = hits(r'\bP(?:[0-9]|1[0-9])\b', allow=KEYS)
gate('no phase references in P8 strings', not ph, str(ph.most_common(5)))
ids = hits(r'\b(?:CR|CF|A-RCV|A-P8|MOD)-\d\d\b', allow=KEYS)
gate('no calculation-rule or parameter IDs in P8 strings', not ids, str(ids.most_common(5)))
dev = hits(r'(?<![.\w])(?:demo|Demo|DEMO|DEMONSTRATION|mock|Mock|soon|Soon|TODO|lorem|placeholder|dummy|Dummy|DUMMY|fixture|prototype|synthetic)\b')
gate('no demo or development wording in P8 strings', not dev, str(dev.most_common(5)))
cm = re.findall(r'DUMMY|DEMONSTRATION', own + (mod[0] if mod else '') + css)
gate('no demo wording in P8 comments', not cm, str(len(cm)))

# 4. the calculation library is the package library and its unit tests pass
if pkg:
    L = (pkg / 'lib' / 'recovery_calc.js').read_text(encoding='utf-8')
    gate('recovery_calc in the hub = package library (byte for byte)', b.count(L.strip()) == 1 and L.strip() in lib)
    node = os.environ.get('NODE') or shutil.which('node') or 'node'
    with tempfile.TemporaryDirectory() as d:
        (pathlib.Path(d) / 'lib').mkdir(); (pathlib.Path(d) / 'tests').mkdir()
        (pathlib.Path(d) / 'lib' / 'recovery_calc.js').write_text(lib[lib.find(L.strip()[:40]):][:len(L.strip())] + '\n', encoding='utf-8')
        shutil.copy(pkg / 'tests' / 'recovery_calc.test.js', pathlib.Path(d) / 'tests')
        r = subprocess.run([node, 'tests/recovery_calc.test.js'], cwd=d, capture_output=True, text=True, timeout=120)
        last = (r.stdout.strip().splitlines() or [''])[-1]
    gate('recovery_calc unit tests on the copy from the hub', r.returncode == 0, last)

print('gates failed:', len(FAILS))
sys.exit(1 if FAILS else 0)
