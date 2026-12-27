"""Release gates for the hub with the 3D model page and the section buttons. One line per gate; exit 1 when any fails.
usage: python3 -I d3_gates.py <input hub> <built hub>          (node from $NODE, else from PATH)
The P7 and P8 gates run on the readable build (--no-pack), see build.sh."""
import collections, hashlib, json, os, pathlib, re, shutil, subprocess, sys, tempfile; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from d3_pack import CALL as PACK, unpack as plainjs

P = pathlib.Path(__file__).resolve().parent.parent; SRC = P / 'src'
a, b = (pathlib.Path(p).read_text(encoding='utf-8') for p in sys.argv[1:3]); FAILS = []
u = PACK.sub(lambda m: plainjs(m.group(1)), b)                                                    # the hub with its page modules unpacked


def gate(name, ok, info=''):
    print('%-4s %s%s' % ('PASS' if ok else 'FAIL', name, (' – ' + str(info)) if info else ''))
    if not ok: FAILS.append(name)


# 1. what must not change
size = len(b.encode()); gate('size under 2000 KB', size < 2048000, '%d B, room %d B' % (size, 2048000 - size))
api = lambda t: re.findall(r'(?m)^API_URL\s*=.*$', t); sett = lambda t: re.search(r'<script id="hub-settings".*?</script>', t, re.S).group(0)
gate('API_URL line and settings block identical to the input', len(api(a)) == 1 and api(a) == api(b) and sett(a) == sett(b))
mods = lambda t: re.findall(r'<script type="text/x-adh-module" data-mod="(\w+)"', t); gate('all page modules kept, three added', mods(b) == mods(a) + ['model', 'plant', 'ask'], '%d modules' % len(mods(b)))


def lib(t, name):
    m = re.search(r'<script>/\* ADH PMIS Hub %s.*?</script>' % re.escape(name), t, re.S); s = m.group(0); k = s.index('/*! ADH PMIS'); return s[k:k + 5 + re.search(r'\n/\*!? ADH PMIS', s[k + 5:]).start() + 1]


for name in ('Cost & EVM layer', 'Recovery layer'): L = lib(a, name); gate('calculation library of the %s byte for byte' % name, b.count(L) == 1, '%d characters' % len(L))
rc = P.parent / 'pmis-hub-p8' / 'package' / 'lib' / 'recovery_calc.js'
if rc.exists(): gate('recovery_calc in the hub = package library', b.count(rc.read_text(encoding='utf-8').strip()) == 1)

# 2. styles: hub tokens only
css = re.search(r'<style id="x3-css">(.*?)</style>', b, re.S).group(1); rest = u.replace(css, ''); own = re.findall(r'HUB\.css\("[\w-]+",("(?:[^"\\]|\\.)*")', u); css += ''.join(json.loads(x) for x in own)   # with the styles inside the two modules
gate('styles of the 3D page and of the question panel travel with their modules', len(own) == 2, '%d B' % sum(len(x) for x in own))
defined = set(re.findall(r'(--[a-z0-9-]+)\s*:', ''.join(re.findall(r'<style[^>]*>(.*?)</style>', rest, re.S)))) | set(re.findall(r'(--[a-z0-9-]+)\s*:', css)) | set(re.findall(r"(?:setProperty\('|style=\")(--[a-z0-9-]+)", ''.join(p.read_text(encoding='utf-8') for p in SRC.rglob('*.js'))))
miss = sorted(set(re.findall(r'var\((--[a-z0-9-]+)\)', css)) - defined); gate('every token the new styles use is defined', not miss, ', '.join(miss))
lit = re.findall(r'(--m3-s[1-5]:)?(#[0-9A-Fa-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\))', css); bad = [x[1] for x in lit if not x[0]]
gate('no colour literals in the new styles (but the five steps of the progress scale)', not bad and len(lit) == 10, bad[:5])
px = re.findall(r'(?:border-radius|font-size|font):[^;}]*\b(?:[1-9]\d*)px', css); px = [x for x in px if '999px' not in x]; gate('no fixed radius or font sizes in the new styles', not px, px[:4])

# colours of the hub (src/palette.css): text on its grounds, figures on status chips, marks on cards, in both themes
pal = re.sub(r'/\*.*?\*/', '', (SRC / 'palette.css').read_text(encoding='utf-8'), flags=re.S)


def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; c = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]; return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


con = lambda x, y: (max(lum(x), lum(y)) + .05) / (min(lum(x), lum(y)) + .05)
for th in ('light', 'dark'):
    T = dict(re.findall(r'(--[\w-]+):\s*(#[0-9A-Fa-f]{6})\b', re.search(r'\.%s\{(.*?)\}' % th, pal, re.S).group(1)))
    duo = [(f, g, 4.5) for f in ('text', 'text-2') for g in ('bg', 'surface', 'surface-2', 'surface-3')] + [('text', s + '-soft', 4.5) for s in ('ok', 'warn', 'crit', 'accent')] + [(s, 'surface', 4.5) for s in ('ok', 'warn', 'crit', 'accent-ink')] + [('on-primary', 'primary', 4.5), ('side-text', 'side-bg', 4.5), ('side-text-2', 'side-bg', 4.5), ('side-text', 'side-2', 4.5), ('chart-actual', 'surface', 3), ('chart-eac', 'surface', 3)]
    duo = [(f, g, m, con(T['--' + f], T['--' + g])) for f, g, m in duo if '--' + f in T and '--' + g in T]; low = ['%s on %s %.1f' % (f, g, c) for f, g, m, c in duo if c < m]; gate('contrast of the %s theme' % th, len(duo) > 18 and not low, ', '.join(low) or '%d pairs, lowest %.1f' % (len(duo), min(c for *_, c in duo)))
left = [l.split(' ⇒ ')[0] for l in (SRC / 'words.txt').read_text(encoding='utf-8').splitlines() if ' ⇒ ' in l]; left = [w for w in left if w in u]; gate('headings in plain words, no table names or rule numbers', not left, left[:3] or 'words.txt')

# 3. wording: string literals of the new source, comments removed
files = sorted(SRC.rglob('*.js')); src = ''.join(p.read_text(encoding='utf-8') for p in files)
plain = re.sub(r'(?m)(^|[\s;{}(,])//[^\n]*', r'\1', re.sub(r'/\*.*?\*/', ' ', src, flags=re.S))
strs = [x or y or z for x, y, z in re.findall(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`", plain)]
hits = lambda rx: collections.Counter(m.group(0) for s in strs for m in re.finditer(rx, s)).most_common(5)
h = hits(r'\bP(?:[0-9]|1[0-9])\b'); gate('no phase references in the new strings', not h, h)
h = hits(r'\b(?:CR|CF|A-RCV|A-P\d|MOD)-\d\d\b'); gate('no calculation-rule IDs in the new strings', not h, h)
h = hits(r'(?<![.\w-])(?:demo|Demo|DEMO|mock|Mock|soon|Soon|TODO|lorem|placeholder(?!=)|dummy|Dummy|DUMMY|fixture|prototype|synthetic)\b'); gate('no demo or development wording in the new strings', not h, h)
net = [u for u in re.findall(r'https?://[^\s"\'`)]+', src + css) if 'www.w3.org' not in u]; gate('no outside address in the new code', not net, net[:3])

# 4. page modules: stored compressed; the unpacker of the hub itself (first part of the view layer) has to return each one exactly, and each has to be valid JavaScript
RUNNER = """const vm = require('vm'), fs = require('fs'), [layer, packs] = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), got = [], c = vm.createContext({ window: { HUB: {}, ADH: {} }, TextDecoder, put: (s) => got.push(s) });
vm.runInContext('Function = function (a, b, code) { put(code); return function () {} }', c); try { vm.runInContext(layer, c); } catch (e) {}
console.log(JSON.stringify(packs.map(([name, p]) => { got.length = 0; let bad = ''; try { c.window.HUB.unzip(p); vm.compileFunction(got[0], ['ADH', 'HUB']); } catch (e) { bad = String(e).slice(0, 160); } return [name, require('crypto').createHash('sha256').update(got[0] || '').digest('hex'), bad]; })));"""
blocks = re.findall(r'<script type="text/x-adh-module" data-mod="(\w+)">(.*?)</script>', b, re.S); packs = [(n, m.group(1)) for n, s in blocks for m in [PACK.search(s)] if m]; MODS = {n: plainjs(p) for n, p in packs}; js = MODS.get('model', '')
node = os.environ.get('NODE') or shutil.which('node') or 'node'
with tempfile.TemporaryDirectory() as d:
    f, g = pathlib.Path(d) / 'run.js', pathlib.Path(d) / 'in.json'; f.write_text(RUNNER, encoding='utf-8'); g.write_text(json.dumps([re.search(r'<script id="x3-layer">(.*?)</script>', b, re.S).group(1), packs]), encoding='utf-8'); r = subprocess.run([node, str(f), str(g)], capture_output=True, text=True)
res = json.loads(r.stdout) if r.returncode == 0 else []; bad = ['%s %s' % (n, e or 'differs') for n, h, e in res if e or h != hashlib.sha256(MODS[n].encode()).hexdigest()]
gate('page modules unpack exactly and are valid', len(res) == len(packs) >= 20 and not bad, ', '.join(bad)[:300] or r.stderr[:300] or '%d modules, %d B packed, %d B unpacked' % (len(packs), sum(len(p) for _, p in packs), sum(len(s.encode()) for s in MODS.values())))
gate('3D module registers itself', 'register("model"' in js, '%d B packed, %d B unpacked' % (len(dict(packs).get('model', '')), len(js)))
eng = (pathlib.Path(__file__).resolve().parent.parent / 'src/m3/engine.js').read_text(encoding='utf-8'); gate('3D page has the picture of the processor first and as reserve', all(x in eng for x in ('putImageData', "lose(G, 'lost')", "lose(C, 'slow')", 'R.paint(')))
gate('3D page in the menu', b.count('["model","quantity","3D model","3D model"]') == 1)

# 5. section buttons: every page has a map and every card named there exists
m = re.search(r'var MAP = \{(.*?)\n  \};', (SRC / 'sections.js').read_text(encoding='utf-8'), re.S).group(1); MAP = dict(re.findall(r"(\w+): '([^']*)'", m))
none = [k for k in mods(a) if k not in MAP and k not in ('reports', 'input', 'xlib')]; gate('every page has section buttons', not none, ', '.join(none) or '%d pages, %d sections' % (len(MAP), sum(len(v.split('|')) for v in MAP.values())))
own = {'k', 'k1', 'k2', 'hero', 'lens'}; ids = {c.split('/')[0] for v in MAP.values() for s in v.split('|') for c in s.split(':')[1].split(',')} - own
gone = sorted(i for i in ids if not re.search(r'["\'`]%s["\'`]|id=\\?["\']?%s\b' % (re.escape(i), re.escape(i)), rest)); gate('every card named in the section map exists', not gone, ', '.join(gone) or '%d cards' % len(ids))

# 6. the locked questions of the microphone: each has a page and an answer and stands, in both languages, in the list for the user
Q = re.findall(r"^  \['(\w+)', '\w+', '(\w+)', '([^']*)', '([^']*)'", (SRC / 'talk' / 'match.js').read_text(encoding='utf-8'), re.M); ans = (SRC / 'talk' / 'answers.js').read_text(encoding='utf-8'); doc = (SRC.parent / 'docs' / 'Daftar_Pertanyaan.md').read_text(encoding='utf-8')
def hiding(root):
    """functions with a name F of their own that still ask it for num(), date() …: that is the formatter of the hub, and the page would stop there"""
    own = re.compile(r'^(?:export )?(?:async )?function \w+\((?:[^)]*, ?)?F\b|^  (?:const|let) (?:[^;]*?, )?F = ', re.M)
    return [q.name + ': ' + re.sub(r'\s+', ' ', t)[:60] for q in sorted(root.rglob('*.js')) for t in re.split(r'\n(?=(?:export )?(?:async )?(?:function|const|let)\b)', q.read_text(encoding='utf-8')) if own.search(t) and re.search(r'\bF\.(?:num|date|int|usd)\(', t)]


bad_f = hiding(SRC); gate('no local name hides the number formatter', not bad_f, bad_f[:3])
miss = [q for q, page, en, lo in Q if not re.search(r'^  async \*?%s\(' % q, ans, re.M) or '"%s"' % page not in b or '*%s*' % en not in doc or '| %s<br>' % lo not in doc]; gate('every locked question has a page, an answer and a line in the list', len(Q) > 30 and not miss, ', '.join(miss) or '%d questions' % len(Q))
DO = re.findall(r"^  \['(\w+)', '([^']*)', '([^']*)'\]", re.search(r'export const DO = \[(.*?)\n\];', (SRC / 'talk' / 'match.js').read_text(encoding='utf-8'), re.S).group(1), re.M); act = (SRC / 'm3' / 'command.js').read_text(encoding='utf-8')
miss = [d for d, en, lo in DO if not re.search(r'(?:^  |^  .*?, )(?:async )?%s\b' % d, act, re.M) or '*%s*' % en.replace('{place}', 'M03') not in doc or '| %s<br>' % lo.replace('{place}', 'M03') not in doc]; gate('every command for the model does something and stands in the list', len(DO) > 6 and not miss, ', '.join(miss) or '%d commands' % len(DO))
gone = sorted({t for t in re.findall(r'`((?:fact|dim|recovery)_\w+)`', doc) if t not in rest}); gate('every table named in the list is read by the hub', not gone, ', '.join(gone))

print('gates failed:', len(FAILS)); sys.exit(1 if FAILS else 0)
