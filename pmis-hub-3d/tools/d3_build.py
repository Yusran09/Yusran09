"""Add the 3D model page and the section buttons to a hub file.
usage: python3 -I d3_build.py <input hub> <output hub> [--no-pack]
Text in, text out: the settings block and every existing module stay as they are. Running it on its own output replaces the added blocks.
Needs esbuild (env ESBUILD, else from PATH) and node (env NODE, else from PATH). --no-pack keeps the script blocks of the earlier layers readable.
The page modules are stored compressed: HUB.unzip("…") of src/unzip.js unpacks them on the first visit, so the file has room for the 3D model."""
import json, os, pathlib, re, subprocess, sys; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from d3_pack import CALL, pack, unpack

P = pathlib.Path(__file__).resolve().parent.parent; SRC = P / 'src'
ARG = [a for a in sys.argv[1:] if not a.startswith('--')]; PACK = '--no-pack' not in sys.argv
ESB = os.environ.get('ESBUILD', 'esbuild'); ENV = dict(os.environ)
if os.environ.get('NODE'): ENV['PATH'] = str(pathlib.Path(os.environ['NODE']).parent) + ':' + ENV['PATH']
VER = '1.17'


def esbuild(args, text=None):
    r = subprocess.run([ESB, '--charset=utf8', '--target=es2020', '--legal-comments=none', '--log-level=warning', *args], input=text.encode() if text is not None else None, capture_output=True, env=ENV)
    if r.returncode or r.stderr.strip(): sys.exit('esbuild: ' + r.stderr.decode()[:1500])
    return r.stdout.decode()


def sub1(t, a, b, what):
    n = t.count(a)
    if n != 1: sys.exit('%s: expected once, found %d times' % (what, n))
    return t.replace(a, b)


safe = lambda js: js.replace('</script', '<\\/script').strip()


zipped = lambda js: 'HUB.unzip("%s");' % pack(js)


t = pathlib.Path(ARG[0]).read_text(encoding='utf-8'); size0 = len(t.encode()); settings = re.search(r'<script id="hub-settings".*?</script>', t, re.S).group(0)

# remove the blocks of an earlier run
t = re.sub(r'\n?<style id="x3-css">.*?</style>', '', t, flags=re.S); t = re.sub(r'\n?<script id="x3-layer">.*?</script>', '', t, flags=re.S); t = re.sub(r'\n?<script type="text/x-adh-module" data-mod="(?:model|plant|ask)">.*?</script>', '', t, flags=re.S)
t = t.replace(',["model","quantity","3D model","3D model"]', '')

# navigation and version
t = sub1(t, '["executive","executive","Executive Summary"]', '["executive","executive","Executive Summary"],["model","quantity","3D model","3D model"]', 'menu entry')
t, n = re.subn(r'(window\.HUB=\{version:")[\d.]+(")', r'\g<1>%s\2' % VER, t); assert n == 1, 'version'
t = re.sub(r"(HUB\.version\s*=\s*')[\d.]+(')", r'\g<1>%s\2' % VER, t)

# the height of the progress S-curve can be set by the section layer (ADH.scH)
t = sub1(t, 'b=Math.round(tt(e*.36,240,420))', 'b=w.scH||Math.round(tt(e*.36,240,420))', 'S-curve height') if 'b=w.scH||' not in t else t

# small charts of the indicator tiles: draw them when their section opens, not only when the page loads
A0, A1 = 'a.isConnected&&a._v2w&&Math.abs(a._v2w-n)>=1&&ia(a,!1)', 'a.isConnected&&n>=60&&Math.abs((a._v2w||0)-n)>=1&&ia(a,!1)'
t = t if A1 in t else sub1(t, A0, A1, 'tile charts')

# bar chart: a long name under a column takes two or three lines instead of running into the next one
b0 = t.index('r.bar=function(t,e)'); b1 = t.index('r.stacked=function(t,e)', b0); bar = t[b0:b1]
if 'X[a].forEach' not in bar:
    bar = sub1(bar, 'y=30,x=[];', 'x=[],X=function(){var q=(t-58)/a.length,z=a.length>Math.max(1,Math.floor((t-48)/56));return a.map(function(l){l=String(e.labelFmt?e.labelFmt(l):l);if(z||6*l.length<=q)return[l];var o=[];l.split(" ").forEach(function(w){var j=o.length-1;j>=0&&6*(o[j].length+1+w.length)<=q?o[j]+=" "+w:o.push(6*w.length>q+18?w.slice(0,Math.floor(q/6)+1)+"\u2026":w)});return o})}(),y=30+13*(Math.max.apply(null,X.map(function(l){return l.length}).concat(1))-1);', 'bar labels')
    bar = sub1(bar, 'a%D===0&&(L+=h(m+a*A+A/2,f-y+16,e.labelFmt?e.labelFmt(t):t,{anchor:"middle"}))', 'a%D===0&&X[a].forEach(function(l,i){L+=h(m+a*A+A/2,f-y+16+13*i,l,{anchor:"middle"})})', 'bar label lines'); t = t[:b0] + bar + t[b1:]

# line chart: room for long value labels at the left ("USD 80.0 M")
L0, L1 = 'T=c(E,D,4),S=C[0],L=C[i-1]>C[0]?C[i-1]:C[0]+864e5,', 'T=c(E,D,4),X9=T.ticks.forEach(function(q){y=Math.max(y,Math.round(6.4*String(h(q)).length+10))}),S=C[0],L=C[i-1]>C[0]?C[i-1]:C[0]+864e5,'
t = t if L1 in t else sub1(t, L0, L1, 'line chart axis')

# line charts: the first colour (0) counts as a choice too; a dashed line has a dashed key
for a, b, k in (('((t.cat||e)%8+1)', '((t.cat??e)%8+1)', 2), ('((t.cat||n)%8+1)', '((t.cat??n)%8+1)', 1), ('((u.cat||p)%8+1)', '((u.cat??p)%8+1)', 1), ('((t.cat??e)%8+1),label:t.label}', '((t.cat??e)%8+1),label:t.label,dash:t.dash}', 1)):
    if b not in t: assert t.count(a) == k, 'line colours %s %d' % (a, t.count(a)); t = t.replace(a, b)

# line chart without a single value: say so instead of an empty axis
t = t if 'empty:!i||!m.length||e.empty' in t else sub1(t, 'empty:!i||!r.length||e.empty', 'empty:!i||!m.length||e.empty', 'line chart without values')

# weekly input: a fresh row is not marked as wrong before somebody types in it or checks it
if 'w.$=1' not in t:
    t = sub1(t, 'f.map((e,i)=>{const n=e=>{const t=r[i].filter(', 'f.map((e,i)=>{const R=w.$||v.fields.some(t=>"ro"!==t[2]&&e[t[0]])?r[i]:[],n=e=>{const t=R.filter(', 'input: cells')
    t = sub1(t, '<td class="x-msg">\'+r[i].map(', '<td class="x-msg">\'+R.map(', 'input: messages'); t = sub1(t, 'q=()=>{const e=k(!1);', 'q=()=>{w.$=1;const e=k(!1);', 'input: check')

# curve of a progress chart: the name of the data date moves to the foot of its line when the curve ends near the top
D0, D1 = 'g+10,"Data date "+n.date(l)', 'w(f)<g+34?o-y-8:g+10,"Data date "+n.date(l)'
t = t if D1 in t else sub1(t, D0, D1, 'data date label')

# cost risk chart: the P80 label stands in the free field between the curve and the columns, not on the curve
if not re.search(r'"P80",\w+\.p80,\w+\(\.72\)-', t): t = sub1(t, "['P80', o.p80, 24]", "['P80', o.p80, sc(0.72) - t]", 'P80 label')

# pictures that fill an empty place, and the large one of the first page: the crane stands on its tracks, and no half crane hangs from the upper edge
for a, b in (('dig:[780,730,210],spmt:[520,716,210],yard:[260,726,200]', 'dig:[780,738,190],spmt:[520,738,190],yard:[260,738,190]'), ('lift:[610,450,340]', 'lift:[590,463,374]'), ('"360 196 880 440"', '"346 197 910 450"')):
    t = t if b in t else sub1(t, a, b, 'picture ' + a[:12])

# plain words: names of tables and numbers of rules leave the headings of the pages (they stay in the explanations of the figures)
if '"</h2><p>"+a(v.hint)' in t and '" → "+a(v.table)+"</h2>' in t:
    for i, l in enumerate((SRC / 'words.txt').read_text(encoding='utf-8').splitlines()):
        if not l.strip() or l.startswith('#'): continue
        a, _, b = l.partition(' ⇒ '); assert _, 'words.txt line %d' % (i + 1); t = sub1(t, a, b, 'words.txt line %d' % (i + 1))

# colours and corner sizes: the values of src/palette.css replace those of the hub in every token block (screen light and dark, paper, print)
pal = re.sub(r'/\*.*?\*/', '', (SRC / 'palette.css').read_text(encoding='utf-8'), flags=re.S)
PAL = {k: dict(re.findall(r'(--[\w-]+):([^;}]+)', re.search(r'\.%s\{(.*?)\}' % k, pal, re.S).group(1))) for k in ('light', 'dark')}
a = t.index('<style'); b = t.index('</style>', a); base = t[a:b]


def tokens(m):
    body, seen = m.group(2), set()
    if body.count('--') < 40: return m.group(0)                      # not a token block
    new = PAL['dark' if 'color-scheme:dark' in body else 'light']; size = '--r-ctl' in body
    body = re.sub(r'(--[\w-]+):([^;]+)', lambda x: seen.add(x.group(1)) or '%s:%s' % (x.group(1), new.get(x.group(1), x.group(2))), body)
    screen = m.group(1).startswith(':root') and ',' not in m.group(1)          # new tokens: screen only, but the colours of the model on paper too
    body += ''.join(';%s:%s' % x for x in new.items() if x[0] not in seen and (re.match(r'--(sv-|cs-|bt$)', x[0]) or (screen and (size or not re.match(r'--(r-|content|focus)', x[0])))))
    return m.group(1) + '{' + body + '}'


base, n = re.subn(r'((?:^|(?<=[}{>\s]))(?::root[^{}]*|\.ui-paper))\{([^{}]*)\}', tokens, base); assert n >= 5, 'token blocks'
t = t[:a] + base + t[b:]

# styles
style = lambda *f: esbuild(['--loader=css', '--minify-whitespace'], ''.join((SRC / x).read_text(encoding='utf-8') for x in f)).strip()
for a, c in (('a?2100:1600', 'a?760:480'), ('var n=null,r=900,i=t.textContent', 'var n=null,r=360,i=t.textContent')):          # entrance of a page: the classes and the counting numbers end early
    assert t.count(a) == 1 or c in t, a; t = t.replace(a, c)
# icons: every stroke becomes a path of its own and the drawing carries its name, so that a stroke can move (src/move.js); the look stays the same
for a, c in (("""+'><path d="'+n+'"/></svg>'}""", """+' data-ic="'+(a[t]?t:"info")+'">'+n.split(/(?=M)/).map(function(d){return'<path d="'+d+'"/>'}).join("")+'</svg>'}"""),
             ('if(Mt.matches||!t||!isFinite(e))return;', 'if(Mt.matches||!t||!isFinite(e)||ADH.move)return;')):          # digits roll instead of counting up
    assert t.count(a) == 1 or c in t, a; t = t.replace(a, c)
css = style('sections.css', 'links.css', 'look.css', 'move.css'); at = t.rindex('</style>', 0, t.index('</head>')) + 8
t = t[:at] + '\n<style id="x3-css">/* ADH PMIS Hub · View layer %s – section buttons, 3D model and question panel, Tideline tokens only */%s</style>' % (VER, css) + t[at:]

# always-on layer: section buttons, links to the 3D page, the microphone in the header
lay = [f for f in ('unzip.js', 'sections.js', 'links.js', 'mic.js', 'move.js') if (SRC / f).exists()]
if lay:
    js = safe(esbuild(['--loader=js', '--minify'], ''.join((SRC / f).read_text(encoding='utf-8') for f in lay)))
    at = t.index('<script type="text/x-adh-module"'); t = t[:at] + '<script id="x3-layer">/* ADH PMIS Hub View layer %s – page modules, section buttons, 3D links, microphone */%s</script>\n' % (VER, js) + t[at:]

# 3D page (engine, model and page) and question panel: one module each, always compressed
own = lambda n, f, front: 'HUB.css(%s,%s%s);' % (json.dumps(n), json.dumps(style(f), ensure_ascii=False), ',1' if front else '')      # the styles of a module travel inside it
mod = own('m3-css', 'model.css', 1) + esbuild(['--bundle', '--format=iife', '--minify', str(SRC / 'm3' / 'page.js')])
stub = '/* ADH PMIS Hub · 3D model (#/model[/<area>][?tag=|block=|part=]) – engine, FPSO model and page */' + zipped(mod)
talk = own('tk-css', 'ask.css', 0) + esbuild(['--bundle', '--format=iife', '--minify', str(SRC / 'talk' / 'ask.js')])
tstub = '/* ADH PMIS Hub · Question panel – microphone, locked questions, answers from the project tables */' + zipped(talk)
work = esbuild(['--bundle', '--format=iife', '--minify', str(SRC / 'm3' / 'dense.js')])          # runs in a thread of its own: the page gets its text
pstub = '/* ADH PMIS Hub · 3D model, thread that draws every area of the vessel in detail */HUB.register("plant",{code:HUB.unpack("%s")});' % pack(work)
at = t.rindex('</script>') + 9; t = t[:at] + ''.join('\n<script type="text/x-adh-module" data-mod="%s">%s</script>' % x for x in (('model', stub), ('plant', pstub), ('ask', tstub))) + t[at:]

# make room: minify the two calculation layers after their libraries (both libraries stay byte for byte) and compress the page modules
if PACK:
    def squeeze(m):
        head, body = m.group(1), m.group(2); k = body.index('/*! ADH PMIS'); cut = re.search(r'\n/\*!? ADH PMIS', body[k + 5:])
        if not cut: return m.group(0)                                # nothing to split: leave the block alone
        k += 5 + cut.start() + 1; return head + body[:k] + safe(esbuild(['--loader=js', '--minify'], body[k:])) + '</script>'
    for name in ('Cost & EVM layer', 'Recovery layer'): t = re.sub(r'(<script>)(/\* ADH PMIS Hub %s.*?)</script>' % re.escape(name), squeeze, t, count=1, flags=re.S)

    def small(m):
        head, name, body = m.group(1), m.group(2), m.group(3); note = re.match(r'\s*(/\*.*?\*/)', body, re.S)
        if name in ('model', 'plant', 'ask') or len(body) < 3000: return m.group(0)
        if CALL.search(body): return head + CALL.sub(lambda x: zipped(unpack(x.group(1)))[:-1], body) + '</script>'   # packed by an earlier run
        js = body[note.end():] if note else body
        if body.count('\n') >= 20: js = esbuild(['--loader=js', '--minify'], '(function(ADH,HUB){' + body + '\n})(ADH,HUB)')
        return head + (re.sub(r'\s+', ' ', note.group(1)) if note else '') + zipped(js.replace('<\\/script', '</script')) + '</script>'
    t = re.sub(r'(<script type="text/x-adh-module" data-mod="(\w+)">)(.*?)</script>', small, t, flags=re.S)

assert re.search(r'<script id="hub-settings".*?</script>', t, re.S).group(0) == settings, 'settings changed'
pathlib.Path(ARG[1]).parent.mkdir(parents=True, exist_ok=True); pathlib.Path(ARG[1]).write_text(t, encoding='utf-8')
print('in %d B · 3D module %d B (raw %d) · thread %d B (raw %d) · question panel %d B (raw %d) · css %d B · out %d B · room %d B' % (size0, len(stub), len(mod), len(pstub), len(work), len(tstub), len(talk), len(css), len(t.encode()), 2048000 - len(t.encode())))
