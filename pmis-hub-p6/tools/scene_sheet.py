"""Scene contact sheet: renders the construction scene at the hub's framings (landing, hero, filler keys at tile/card/strip
aspect ratios) in light and dark, without the hub. Usage: scene_sheet.py OUTDIR [keys…]"""
import json, pathlib, re, sys
P6 = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(P6 / 'src'))
import tokens_v2  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
css = (P6 / 'src' / 'v2.css').read_text()
a = css.index('/* ---------- 10 · the scene'); b = css.index('/* ---------- 11 · responsive')
scss = css[a:b]
js = (P6 / 'src' / '_scene.js').read_text()
f = (P6 / 'src' / '_v2f.js').read_text()
m = re.search(r'var SCN = (\{.*?\});', f, re.S); scn = m.group(1)
m = re.search(r'var SCN_WIDE = (\{.*?\});', f, re.S); wide = m.group(1)
b2 = (P6 / 'src' / '_v2b.js').read_text()
land = re.search(r"mountScene\(\$\('\.v2-scene\[data-scene=\"land\"\]'\), '([^']+)'", b2).group(1)
hero = re.search(r"mountScene\(\$\('\.v2-scene', sec\), '([^']+)'", b2).group(1)
keys = sys.argv[2:] or None
html = '''<!doctype html><html><head><meta charset="utf-8"><style>%s
body{margin:0;padding:16px;background:#888;font:12px system-ui;display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}
figure{margin:0;background:#fff;padding:4px} figcaption{padding:2px 0 4px;color:#222}
.v2-scene{position:relative} %s</style></head><body><script>
(function(){ %s
 window.scene = scene; })();
var SCN = %s, SCN_WIDE = %s;
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function sceneView(key, w, h) {
  var a = Math.max(0.3, w / Math.max(1, h)), f = (a > 3 && (SCN_WIDE[key] || SCN_WIDE._)) || SCN[key] || SCN.lift, vh = f[2], vw = vh * a;
  if (vw > 1500) { vw = 1500; vh = vw / a; }
  if (vh > 980) { vh = 980; vw = vh * a; }
  var x = clamp(f[0] - vw / 2, -200, 1400 - vw), y = clamp(f[1] - vh / 2, -200, 860 - vh);
  return [x, y, vw, vh].map(function (v) { return Math.round(v); }).join(' ');
}
function add(label, w, h, view){ var fg=document.createElement('figure'); fg.innerHTML='<figcaption>'+label+' · '+view+'</figcaption><div class="v2-scene" style="width:'+w+'px;height:'+h+'px">'+scene(view)+'</div>'; document.body.appendChild(fg); }
var mode = location.hash.slice(1) || 'all';
if (mode === 'all' || mode === 'land') { add('landing 760x600', 760, 600, %s); add('landing phone 390x300', 390, 300, %s); add('hero 640x320', 640, 320, %s); }
var keys = %s || Object.keys(SCN);
if (mode === 'all' || mode === 'keys') keys.forEach(function(k){ add(k+' tile', 300, 300, sceneView(k,300,300)); add(k+' card', 560, 360, sceneView(k,560,360)); add(k+' strip', 900, 200, sceneView(k,900,200)); });
if (mode === 'world') add('world', 1600, 1060, '-200 -200 1600 1060');
</script></body></html>''' % (tokens_v2.css(), scss, js, scn, wide, json.dumps(land), json.dumps(land), json.dumps(hero), json.dumps(keys))
(out / 'sheet.html').write_text(html)
with sync_playwright() as pw:
    br = pw.chromium.launch()
    for th in ('light', 'dark'):
        for mode in ('world', 'land', 'keys'):
            ctx = br.new_context(viewport={'width': 1900, 'height': 900}, device_scale_factor=1, color_scheme=th, reduced_motion='reduce')
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.goto((out / 'sheet.html').resolve().as_uri() + '#' + mode)
            pg.evaluate('t => document.documentElement.setAttribute("data-theme", t)', th)
            pg.wait_for_timeout(300)
            pg.screenshot(path=str(out / ('%s_%s.png' % (mode, th))), full_page=True)
            if errs: print(th, mode, 'ERR', errs[:3])
            ctx.close()
    br.close()
print('sheet ok', land, hero)
