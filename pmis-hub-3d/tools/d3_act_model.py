"""Behaviour of the 3D page with a real pointer, touch and keyboard; schedule slider, colour modes, print, saved picture. All of it without a graphics card.
The model also has to stay on the screen when the graphics process of the browser stops several times (crash) and when the helpers (web workers) are
refused, never answer, have an error or stop later. frame and csp: the hub inside two frames with the limits of an Apps Script web app, without and
with a security policy that forbids helpers.
usage: python3 -I d3_act_model.py <hub> <mouse|touch|state|keys|print|crash|refused|silent|broken|stopped|frame|csp>"""
import base64, functools, http.server, sys, pathlib, os, json, threading; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from d3_common import *
from playwright.sync_api import sync_playwright
hub, part = sys.argv[1:3]; SC = SCOPE
pins = mock(DS, PORT); url = test_copy(hub, str(RUN / ('act_%s.html' % part)), PORT); OUT = RUN / 'model'; OUT.mkdir(exist_ok=True); bad = []
def ok(n, v, x=''):
    print(('ok   ' if v else 'FAIL ') + n, x if (x != '' and x is not None) else ''); v or bad.append(n)
# a visible point of an object: centre of a triangle that the picker really returns
PT = """(f) => { const K = HUB.out.model, E = K.E, W = K.cv.clientWidth, H = K.cv.clientHeight, r = K.cv.getBoundingClientRect(), fn = new Function('o', 'return ' + f); const c = {};
  const st = innerWidth < 760 ? 14 : 26; let hits = 0; for (let y = H * .3; y < H - 130 && hits < 14; y += st) for (let x = W * .12; x < W - (innerWidth < 760 ? 20 : 370) && hits < 14; x += st) { const el = document.elementFromPoint(r.left + x, r.top + y); if (el !== K.cv) continue; const h = E.pick(x, y); if (!h) continue; const o = K.V.O[h.id]; if (!o || !fn(o)) continue; (c[h.id] = c[h.id] || []).push([x, y]); hits++; }
  const b = Object.keys(c).sort((p, q) => c[q].length - c[p].length)[0]; if (b == null) return null; const L = c[b], m = L[L.length >> 1]; return { x: r.left + m[0], y: r.top + m[1], id: +b, u: K.V.O[b].u, k: K.V.O[b].k, tag: K.V.O[b].tag || '', n: K.V.O[b].n }; }"""
# helpers of the scene (web workers) under bad conditions
WK = {'refused': "window.Worker = function () { throw new DOMException('refused', 'SecurityError') }", 'silent': "window.Worker = class { postMessage() {} terminate() {} }",
      'broken': "{ const W = Worker; window.Worker = class extends W { constructor() { super(URL.createObjectURL(new Blob(['throw new Error(1)']))) } } }", 'stopped': "{ const W = Worker; window.Worker = class extends W { postMessage(m) { if (!window.__mute) super.postMessage(m) } } }"}
def seen(page):
    """number of colours in the middle of the scene, taken from a screenshot: what the user sees, not what the page believes to have drawn"""
    b = page.evaluate('(() => { const r = HUB.out.model.cv.getBoundingClientRect(); return { x: r.left + r.width * .1, y: r.top + r.height * .25, width: r.width * .55, height: r.height * .5 } })()'); s = base64.b64encode(page.screenshot(clip=b)).decode()
    return page.evaluate('async (s) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = document.createElement("canvas"); c.width = 200; c.height = 96; const g = c.getContext("2d"); g.drawImage(i, 0, 0, 200, 96); const d = g.getImageData(0, 0, 200, 96).data, m = new Set(); for (let k = 0; k < d.length; k += 4) m.add((d[k] >> 4) << 8 | (d[k + 1] >> 4) << 4 | d[k + 2] >> 4); return m.size }', s)
class Nested:
    """the hub in the inner of two frames, written into it by script as Apps Script does; pointer and screenshots go to the window"""
    def __init__(self, page, csp):
        class H(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *a): pass
            def end_headers(self):
                if csp: self.send_header('Content-Security-Policy', "script-src 'unsafe-inline' 'unsafe-eval' https: http:; object-src 'none'")
                super().end_headers()
        s = http.server.ThreadingHTTPServer(('localhost', 0), functools.partial(H, directory=str(RUN))); threading.Thread(target=s.serve_forever, daemon=True).start(); o, i = ('%s_%s.html' % (k, part) for k in ('outer', 'inner')); css = '<style>body{margin:0;overflow:hidden}iframe{border:0;width:100vw;height:100vh;display:block}</style>'
        (RUN / o).write_text('<!doctype html>' + css + '<iframe sandbox="allow-downloads allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts allow-top-navigation-by-user-activation" src="' + i + '"></iframe>')
        (RUN / i).write_text('<!doctype html>' + css + '<iframe id="u"></iframe><script>fetch("act_%s.html").then(r => r.text()).then(t => { const d = document.getElementById("u").contentWindow.document; d.open(); d.write(t); d.close() })</script>' % part)
        self.p = page; page.goto('http://localhost:%d/%s' % (s.server_address[1], o)); page.frame_locator('iframe').frame_locator('iframe').locator('#lgUser').wait_for(state='visible', timeout=30000)
        self.f = next(f for f in page.frames if f.parent_frame and f.parent_frame.parent_frame); f = self.f; f.fill('#lgUser', USER); f.fill('#lgPin', pins[USER]); f.click('#lgBtn'); f.wait_for_selector('#main[data-ready]', timeout=90000)
    def __getattr__(self, k): return getattr(self.p if k in ('mouse', 'keyboard', 'screenshot') else self.f, k)
with sync_playwright() as pw:
    br = pw.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] if part == 'crash' else BARE); mob = part == 'touch'; ctx = br.new_context(**VPS['mobile' if mob else 'desktop'], reduced_motion='reduce'); page = ctx.new_page(); fonts(page); LOG = []
    page.on('console', lambda m: m.type in ('error', 'warning') and LOG.append(m.text[:240])); page.on('pageerror', lambda e: LOG.append('pageerror ' + str(e)[:300])); 
    if part in WK: page.add_init_script(WK[part])
    if part in ('frame', 'csp'): page = Nested(page, part == 'csp')
    else: login(page, url, pins)
    scope(page)
    print(go(page, 'model', 1500) or 'ready'); cam = lambda: page.evaluate('(() => { const c = HUB.out.model.E.cam; return [c.t, c.yaw, c.pitch, c.dist].flat().map(v => +v.toFixed(3)) })()'); h2 = lambda: page.evaluate('(() => { const e = document.querySelector(".m3-panel h2"); return e ? e.textContent : "" })()'); hsh = lambda: page.evaluate('location.hash')
    idle = lambda: page.wait_for_function('!HUB.out.model.E.busy()', timeout=30000)
    done = lambda: page.wait_for_function('HUB.out.model.E.done()', timeout=45000); info = lambda: page.evaluate('HUB.out.model.E.info()'); idle()
    if part == 'mouse':
        p = page.evaluate(PT, "o.k==='blk'||o.k==='str'"); print(p); page.mouse.move(p['x'], p['y'], steps=4); page.wait_for_timeout(500); tip = page.evaluate('(() => { const t = document.querySelector(".m3-tip"); return t.hidden ? "" : t.innerText.replace(/\\n/g, " | ") })()'); ok('hover shows a tip', bool(tip), tip)
        c0 = cam(); page.mouse.click(p['x'], p['y']); page.wait_for_timeout(500); ok('click opens the area', p['u'] in hsh() and bool(h2()), hsh() + ' · ' + h2()); ok('click keeps the camera', cam() == c0)
        page.mouse.dblclick(p['x'], p['y']); page.wait_for_timeout(700); idle(); ok('double click zooms', cam()[5] < c0[5], '%s → %s' % (c0[5], cam()[5])); page.screenshot(path=str(OUT / 'dbl.png'))
        c0 = cam(); page.mouse.move(500, 500); page.mouse.down(); page.mouse.move(640, 540, steps=6); page.mouse.up(); page.wait_for_timeout(300); c1 = cam(); ok('drag turns', abs(c1[3] - c0[3]) > .3 and abs(c1[4] - c0[4]) > .05, '%s → %s' % (c0[3:5], c1[3:5]))
        page.mouse.wheel(0, 400); page.wait_for_timeout(300); c2 = cam(); ok('wheel zooms out', c2[5] > c1[5] * 1.2, '%s → %s' % (c1[5], c2[5])); page.keyboard.down('Shift'); page.mouse.down(); page.mouse.move(560, 480, steps=5); page.mouse.up(); page.keyboard.up('Shift'); page.wait_for_timeout(300); c3 = cam(); ok('shift drag moves', c3[:3] != c2[:3] and c3[3] == c2[3], '%s → %s' % (c2, c3))
        page.click('.m3-side [data-x=home]'); page.wait_for_timeout(500); idle(); ok('home clears the selection', hsh() == '#/model' and not page.query_selector('.m3-panel h2'), hsh())
        p = page.evaluate(PT, "o.k==='eq' && o.tag"); print(p)
        if p: page.mouse.click(p['x'], p['y']); page.wait_for_timeout(500); ok('equipment opens with its tag', p['tag'] in hsh(), hsh()); page.click('.m3-panel [data-a=zoom]'); page.wait_for_timeout(500); idle(); page.screenshot(path=str(OUT / 'eq.png')); page.click('.m3-panel [data-a=iso]'); page.wait_for_timeout(700); page.screenshot(path=str(OUT / 'iso.png')); page.click('.m3-panel [data-a=more]'); page.wait_for_timeout(1500); d = page.query_selector('.ui-drawer h2'); ok('work packages opens the drill drawer', bool(d), d and d.inner_text()); page.screenshot(path=str(OUT / 'drill.png')); page.keyboard.press('Escape'); page.wait_for_timeout(500); ok('escape closes only the drawer', not page.query_selector('.ui-drawer.is-open') and bool(h2()), h2())
        page.click('.m3-panel [data-a=var]'); page.wait_for_selector('#main[data-ready^=progress]', timeout=20000); page.wait_for_timeout(600); ok('S-curve goes to the filtered progress page', 'area=' in hsh(), hsh()); page.go_back(); page.wait_for_selector('#main[data-ready^=model]', timeout=20000); page.wait_for_timeout(900); ok('back returns to the area', '/F' in hsh() and bool(h2()), hsh() + ' · ' + h2())
    elif part == 'touch':
        cdp = ctx.new_cdp_session(page); T = lambda ty, pts: cdp.send('Input.dispatchTouchEvent', {'type': ty, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
        p = page.evaluate(PT, "o.k==='str'||o.k==='blk'"); print(p); page.touchscreen.tap(p['x'], p['y']); page.wait_for_timeout(900); idle(); ok('tap opens the sheet', bool(h2()) and page.evaluate('document.querySelector(".m3").dataset.panel') == 'on', hsh() + ' · ' + h2()); page.screenshot(path=str(OUT / 'tap.png'))
        y = page.evaluate('scrollY'); c0 = cam(); T('touchStart', [(180, 330)]); [T('touchMove', [(180 + i * 12, 330 + i * 2)]) for i in range(1, 8)]; T('touchEnd', []); page.wait_for_timeout(500); c1 = cam(); ok('one finger turns, page stays', abs(c1[3] - c0[3]) > .2 and page.evaluate('scrollY') == y, '%s → %s' % (c0[3:5], c1[3:5]))
        T('touchStart', [(150, 300), (230, 340)]); [T('touchMove', [(150 - i * 6, 300 - i * 3), (230 + i * 6, 340 + i * 3)]) for i in range(1, 9)]; T('touchEnd', []); page.wait_for_timeout(500); c2 = cam(); ok('pinch zooms in', c2[5] < c1[5] * .8, '%s → %s' % (c1[5], c2[5]))
        page.click('.m3-side [data-x=panel]'); page.wait_for_timeout(600); ok('panel button closes the sheet', page.evaluate('document.querySelector(".m3").dataset.panel') == 'off'); page.screenshot(path=str(OUT / 'sheetoff.png')); page.click('.m3-side [data-x=views]'); page.wait_for_timeout(300); page.screenshot(path=str(OUT / 'views.png')); page.click('.m3-pop:not([hidden]) [data-v=aft]'); page.wait_for_timeout(500); idle(); page.screenshot(path=str(OUT / 'aft_m.png')); ok('view menu', page.evaluate('HUB.out.model.E.cam.yaw') < -1.9)
        page.click('.m3-side [data-x=panel]'); page.wait_for_timeout(600); r = page.query_selector('.m3-panel [data-u=F20-M05]'); r.scroll_into_view_if_needed(); r.click(); page.wait_for_timeout(900); idle(); ok('row in the list flies to the module', 'F20-M05' in hsh(), h2()); page.screenshot(path=str(OUT / 'row_m.png'))
    elif part == 'state':
        M = lambda: page.evaluate('(() => { const E = HUB.out.model.E, V = HUB.out.model.V, r = {}; V.O.forEach(o => { const s = E.get(o.i); const k = o.k; (r[k] = r[k] || [0, 0]); r[k][0] += s[4]; r[k][1]++; }); return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +(v[0] / v[1]).toFixed(2)])) })()')
        a = M(); print(a); page.evaluate('(() => { const r = document.querySelector(".m3-tl input"); r.value = r.max; r.dispatchEvent(new Event("input", { bubbles: true })) })()'); page.wait_for_timeout(400); b = M(); ok('end of the schedule: everything built', all(v > .97 for v in b.values()), b); page.screenshot(path=str(OUT / 'end.png'))
        page.evaluate('(() => { const r = document.querySelector(".m3-tl input"); r.value = r.min; r.dispatchEvent(new Event("input", { bubbles: true })) })()'); page.wait_for_timeout(400); c = M(); ok('start of the schedule: nothing built', all(c[k] < .05 for k in ('blk', 'str', 'eq', 'pip') if k in c), c); page.screenshot(path=str(OUT / 'start.png'))
        page.click('.m3-tl [data-x=now]'); page.wait_for_timeout(500); ok('back to the data date', M() == a, page.inner_text('.m3-tl output').replace('\n', ' ')); page.click('[data-pl="1"]'); page.wait_for_timeout(500); d = M(); ok('baseline is ahead of actual', d['blk'] >= a['blk'] and d['str'] > a['str'], d); print(page.inner_text('.m3-tl output').replace('\n', ' ')); page.screenshot(path=str(OUT / 'base.png')); page.click('[data-pl="0"]')
        t0 = page.inner_text('.m3-tl output'); page.click('.m3-tl [data-x=play]'); page.wait_for_timeout(1800); t1 = page.inner_text('.m3-tl output'); page.click('.m3-tl [data-x=play]'); page.wait_for_timeout(300); t2 = page.inner_text('.m3-tl output'); page.wait_for_timeout(700); ok('play runs and stops', t1 != t0 and page.inner_text('.m3-tl output') == t2, repr((t0, t1, t2))); page.click('.m3-tl [data-x=now]')
        for m in ('prog', 'spi', 'delay', 'float', 'weight', 'disc'): page.click('.m3-mode [data-m=%s]' % m); page.wait_for_timeout(450); page.screenshot(path=str(OUT / ('mode_%s.png' % m)))
        page.click('.m3-mode [data-m=built]'); page.click('.m3-side [data-x=cut]'); page.wait_for_timeout(500); page.screenshot(path=str(OUT / 'cut.png')); page.click('.m3-side [data-x=cut]'); page.click('.m3-side [data-x=lift]'); page.wait_for_timeout(500); page.screenshot(path=str(OUT / 'lift.png')); page.click('.m3-side [data-x=lift]'); page.click('.m3-side [data-x=layers]'); page.wait_for_timeout(300); page.click('.m3-pop:not([hidden]) label:has([data-l=str])'); page.wait_for_timeout(400); page.screenshot(path=str(OUT / 'layers.png')); ok('layer switch hides the structure', page.evaluate('(() => { const K = HUB.out.model; return K.V.O.filter(o => o.k === "str").every(o => K.E.get(o.i)[5] === 0) })()')); page.click('.m3-pop:not([hidden]) label:has([data-l=str])')
    elif part == 'keys':
        page.focus('.m3 canvas'); c0 = cam(); page.keyboard.press('ArrowLeft'); page.keyboard.press('ArrowUp'); page.keyboard.press('+'); page.wait_for_timeout(400); c1 = cam(); ok('arrow keys and + move the camera', c1[3] != c0[3] and c1[4] > c0[4] and c1[5] < c0[5]); page.fill('.m3-find input', 'compressor'); page.wait_for_timeout(300); n = page.evaluate('document.querySelectorAll(".m3-list .m3-row--t").length'); ok('search finds equipment', n > 0, n); page.screenshot(path=str(OUT / 'search.png'))
        if n: page.click('.m3-list .m3-row--t'); page.wait_for_timeout(700); idle(); ok('search result flies to the tag', 'tag=' in hsh(), hsh())
        page.focus('.m3 canvas'); page.keyboard.press('Escape'); page.wait_for_timeout(300); ok('escape clears the selection', hsh() == '#/model', hsh()); page.fill('.m3-find input', ''); page.click('.m3-flt [data-f=late]'); page.wait_for_timeout(200); L = page.evaluate('document.querySelectorAll(".m3-list [data-u^=F]").length'); page.click('.m3-flt [data-f=all]'); page.wait_for_timeout(200); A = page.evaluate('document.querySelectorAll(".m3-list [data-u^=F]").length'); ok('filter behind plan', 0 < L < A, '%d of %d' % (L, A))
        page.click('#hubTheme') if page.query_selector('#hubTheme') else page.evaluate('ADH.theme.set("dark")'); page.wait_for_timeout(700); page.screenshot(path=str(OUT / 'dark.png')); page.evaluate('ADH.theme.set("light")')
        go(page, 'progress', 600); go(page, 'model/F20-M07', 1200); idle(); ok('coming back opens the asked module', h2() != '', h2()); page.evaluate('HUB.setScope("K2"); HUB.render(true)'); page.wait_for_function('HUB.out.model.scope === "K2"', timeout=30000); page.wait_for_timeout(900); idle(); ok('another contract scope rebuilds the model', page.evaluate('HUB.out.model.scope') == 'K2', page.inner_text('.m3-panel .m3-hd').replace('\n', ' ')[:120]); page.screenshot(path=str(OUT / 'k2.png'))
    elif part == 'print':
        def save(what, name):
            page.click('[data-x=views]'); page.wait_for_timeout(250)
            with page.expect_download() as d: page.click('[data-x=save]')
            d.value.save_as(str(OUT / name)); ok('saved picture of ' + what, d.value.suggested_filename.startswith('ADH_3D_' + what + '_') and (OUT / name).stat().st_size > 50000, d.value.suggested_filename); page.wait_for_timeout(400); ok('the menu closes', not page.is_visible('[data-x=save]'))
        page.pdf(path=str(OUT / 'fpso.pdf'), print_background=True, prefer_css_page_size=True); save('FPSO', 'fpso.png'); go(page, 'model/F20-M03?mode=delay', 2500); save('F20-M03', 'module.png'); page.pdf(path=str(OUT / 'module.pdf'), print_background=True, prefer_css_page_size=True); page.wait_for_timeout(500); ok('the live scene is back after printing', page.evaluate("document.querySelectorAll('.m3 canvas').length") == 1)
    else:
        if part == 'crash':
            cdp = br.new_browser_cdp_session()
            for i in range(4): cdp.send('Browser.crashGpuProcess'); page.wait_for_timeout(600)
        done(); page.wait_for_timeout(300); n = seen(page); i = info(); ok('the model is on the screen', n > 80, '%d colours · %s' % (n, i)); ok('helpers', i['on'] if part in ('crash', 'stopped', 'frame') else not i['helpers'], i['helpers'])
        if part == 'crash': cdp.send('Browser.crashGpuProcess'); page.wait_for_timeout(900); n = seen(page); ok('it stays there without any input', n > 80, '%d colours' % n)
        if part == 'stopped': page.evaluate('window.__mute = 1')
        f, c0 = info()['pictures'], cam(); page.mouse.move(500, 420); page.mouse.down(); [page.mouse.move(500 + k * 14, 420 + k * 2) for k in range(10)]; page.mouse.up(); page.wait_for_timeout(300 if part != 'stopped' else 7000); ok('turning works', cam()[3] != c0[3] and info()['pictures'] > f, '%s pictures' % (info()['pictures'] - f))
        page.click('.m3-panel [data-u=F20-M03]'); done(); page.wait_for_timeout(300); n = seen(page); ok('module on the screen', n > 80 and 'F20-M03' in hsh(), '%d colours · %s' % (n, info())); page.screenshot(path=str(OUT / (part + '.png')))
    if part in ('frame', 'csp'): LOG = [m for m in LOG if not any(k in m for k in ('can escape its sandboxing', 'focus-without-user-activation', 'Creating a worker from'))]          # notes about the frames and the policy of this test
    err = page.evaluate('(HUB.errors || []).map(e => String(e && (e.stack || e.message) || e).slice(0, 300))'); ok('no console errors', not quiet(LOG) and not err, quiet(LOG)[:4] + err); br.close()
print('FAILED: ' + ', '.join(bad) if bad else 'all ok'); [(RUN / (n % part)).unlink(missing_ok=True) for n in ('act_%s.html', 'outer_%s.html', 'inner_%s.html')]
