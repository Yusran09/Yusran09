"""Small motions (src/move.js): the split icons look like the old ones, every icon in a button has a movement that ends where it began, the bell rings, digits roll while the text is already right,
the mark of a tab glides, a saved file shows a tick, nothing stays behind and nothing moves with "reduce motion".   args: page icons | exec | model | touch | still"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import d3_common as C
from playwright.sync_api import sync_playwright
pins = C.mock(); part = sys.argv[2]; url = C.test_copy(sys.argv[1], C.RUN / ('t_motion_%s.html' % part)); bad = 0
def say(ok, t):
    global bad; bad += not ok; print(('PASS ' if ok else 'FAIL ') + t)
REST = "() => ({ digits: document.querySelectorAll('mv-n').length, marks: document.querySelectorAll('mv-g,.mv-h,mv-p').length })"
# every movement: the strokes exist, the end is the rest position (a turn may end in a position that looks the same)
TABLE = r"""() => { const M = ADH.move.icons, P = ADH.icons.paths, out = [], box = document.createElement('div'); document.body.appendChild(box);
  for (const n in M) { if (!P[n]) { out.push(n + ': no such icon'); continue; } box.innerHTML = ADH.icon(n); const L = [...box.querySelectorAll('path')], pts = (p, T) => { const l = p.getTotalLength(), R = []; for (let i = 0; i <= 24; i++) { const q = p.getPointAtLength(l * i / 24); R.push(T ? T(q) : [q.x, q.y]); } return R; };
    let end = 0; for (const q of M[n]) { const I = q[0] === '*' ? L.map((x, i) => i) : [].concat(q[0]); if (I.some((i) => !L[i])) { out.push(n + ': stroke ' + I + ' of ' + L.length); continue; } end = Math.max(end, q[3] + (I.length - 1) * (q[6] || 0));
      if (q[1] === 'd') continue; const v = q[2], z = v[v.length - 1], rest = q[1] === 's' || q[1] === 'u' || q[1] === 'v' ? 1 : 0;
      if (q[1] === 'r' && z % 360) { const a = z * Math.PI / 180, x = q[4] == null ? 12 : q[4], y = q[5] == null ? 12 : q[5], all = L.flatMap((p) => { const l = p.getTotalLength(), R = []; for (let i = 0; i <= 200; i++) { const k = p.getPointAtLength(l * i / 200); R.push([k.x, k.y]); } return R; });
        const d = Math.max(...I.flatMap((i) => pts(L[i], (k) => [x + (k.x - x) * Math.cos(a) - (k.y - y) * Math.sin(a), y + (k.x - x) * Math.sin(a) + (k.y - y) * Math.cos(a)])).map((k) => Math.min(...all.map((m) => Math.hypot(m[0] - k[0], m[1] - k[1]))))); if (d > .35) out.push(n + ': jumps ' + d.toFixed(2) + ' at the end'); }
      else if (q[1] === 't' ? z[0] || z[1] : q[1] === 'r' ? 0 : z !== rest) out.push(n + ': ends at ' + z); }
    if (end > 700) out.push(n + ': ' + end + ' ms'); }
  box.remove(); return [Object.keys(M).length, out]; }"""
# the drawing with separate strokes against the same drawing as one path, compared in squares of one pixel of the screen (4 x 4 here)
LOOK = r"""async () => { const P = ADH.icons.paths, N = Object.keys(P), S = 96, W = 16 * S, H = Math.ceil(N.length / 16) * S, sheet = async (f) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    const s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' + N.map((n, i) => '<svg x="' + i % 16 * S + '" y="' + Math.floor(i / 16) * S + '" width="' + S + '" height="' + S + '" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + f(n) + '</svg>').join('') + '</svg>';
    const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(s); await im.decode(); g.drawImage(im, 0, 0); return g.getImageData(0, 0, W, H).data; };
  const box = document.createElement('div'), a = await sheet((n) => '<path d="' + P[n] + '"/>'), b = await sheet((n) => { box.innerHTML = ADH.icon(n); return [...box.firstChild.children].map((p) => '<path d="' + p.getAttribute('d') + '"/>').join(''); });
  let most = 0; const names = new Set(); for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { let d = 0; for (let k = 0; k < 16; k++) { const i = ((y + (k >> 2)) * W + x + k % 4) * 4; d += a[i] - b[i]; } d = Math.abs(d) / 16; if (d > most) most = d; if (d > 32) names.add(N[Math.floor(y / S) * 16 + Math.floor(x / S)]); } return [N.length, Math.round(most), [...names]]; }"""
# every icon inside something that can be pressed, visible or not
USED = "() => [...new Set([...document.querySelectorAll('a svg.ui-ico,button svg.ui-ico,summary svg.ui-ico,label svg.ui-ico,[role=tab] svg.ui-ico,[role=button] svg.ui-ico')].map((s) => s.getAttribute('data-ic')))].filter((n) => !ADH.move.icons[n])"
WATCH = r"""(() => { window.LOG = { text: {}, rang: 0, ghosts: 0, blank: 0, blink: 0, digits: 0, moved: 0, swap: 0, jump: 0, font: [], W: new Map() }; const A = Element.prototype.animate; Element.prototype.animate = function () { LOG.moved++; if (this.matches('svg')) LOG.swap++; if (this.closest && this.closest('#hubBell svg')) LOG.rang++; return A.apply(this, arguments); };
  const on = (l) => l.querySelector('[aria-selected=true],[aria-pressed=true]'), css = (e) => getComputedStyle(e);
  new MutationObserver((L) => { for (const m of L) {
    for (const n of m.addedNodes) {
      if (n.nodeName === 'MV-G') { LOG.ghosts++; const l = m.target, c = css(n).backgroundColor; setTimeout(() => { const q = l.isConnected && on(l); if (q && !l.querySelector('mv-g') && css(q).backgroundColor !== c) LOG.blank++; }, 700); }          // the mark looks like the button it goes to
      if (n.nodeName === 'MV-N') { LOG.digits++; LOG.W.set(n, [m.target, m.target.offsetWidth, m.target.offsetHeight]); n.querySelectorAll('mv-c,mv-s').forEach((c) => { if (css(c).font !== css(m.target).font || css(c).color !== css(m.target).color) LOG.font.push(m.target.className + ' ' + css(c).fontSize + ' in ' + css(m.target).fontSize); }); }
    }
    for (const o of m.removedNodes) {
      if (o.nodeName === 'MV-G') { const q = on(m.target); if (q && q.getAnimations().some((k) => /shadow|background/.test(k.transitionProperty || ''))) LOG.blink++; }          // the button has its own look at once
      const w = LOG.W.get(o); if (w && w[0].isConnected && w[0].offsetWidth) LOG.jump = Math.max(LOG.jump, Math.abs(w[0].offsetWidth - w[1]), Math.abs(w[0].offsetHeight - w[2]));
    } }
    document.querySelectorAll('.v2-hero__num,.ui-kpi__val,.m3-big>b').forEach((e) => { const k = e.className + '|' + (e.closest('.ui-kpi') ? e.closest('.ui-kpi').querySelector('.ui-kpi__lbl').textContent : ''), t = e.textContent; (LOG.text[k] = LOG.text[k] || new Set()).add(t); }); }).observe(document, { childList: true, subtree: true, characterData: true }); })()"""
with sync_playwright() as p:
    b = p.chromium.launch(args=C.BARE); o = {'viewport': {'width': 1536, 'height': 800}, 'accept_downloads': True}
    if part == 'touch': o = dict(p.devices['Pixel 7'], accept_downloads=True)
    if part == 'still': o['reduced_motion'] = 'reduce'
    x = b.new_context(**o); x.add_init_script(WATCH); g = x.new_page(); err = []; g.on('pageerror', lambda e: err.append(str(e)[:160])); clean = lambda ms=900: (g.wait_for_timeout(ms), g.evaluate(REST) == {'digits': 0, 'marks': 0})[1]
    model = lambda u: (g.evaluate("(u) => { location.hash = '#/model/' + u }", u), g.wait_for_function("(u) => { const s = HUB.out.model; return s && s.E && s.B && s.B.full && (s.F || {}).u === u && !s.E.busy() }", arg=u, timeout=60000))
    playing = lambda s: g.evaluate("(s) => [...document.querySelectorAll(s + ' svg path')].filter((p) => p.getAnimations().length).length", s)
    C.login(g, url, pins, route='executive')
    if part == 'icons':
        g.evaluate("HUB.loadModule('model')"); n, out = g.evaluate(TABLE); say(n > 100 and not out, '%d icons have a movement; each uses strokes that exist, ends where it began and is over in 0.7 s %s' % (n, out[:8]))
        n, most, names = g.evaluate(LOOK); say(n > 130 and not names, '%d icons drawn stroke by stroke look like the old ones, greatest difference %d of 255 %s' % (n, most, names[:8]))
        miss = set(); same = 0; tw = set(); routes = g.evaluate("[...document.querySelectorAll('.ui-nav__a')].map((a) => a.getAttribute('href')).filter((h) => /^#/.test(h || ''))")
        for h in routes:
            g.evaluate("(h) => { if (location.hash === h) return; document.querySelector('#main').removeAttribute('data-ready'); location.hash = h }", h)
            try: g.wait_for_selector('#main[data-ready]', timeout=25000); g.wait_for_timeout(150)
            except Exception: miss.add('page ' + h)
            miss |= set(g.evaluate(USED)); same += g.evaluate("document.querySelectorAll('svg.ui-ico[data-i]').length")          # data-i belongs to the charts and tables
            tw |= set(g.evaluate("[...document.querySelectorAll('.sx-tab')].map((t) => t.querySelector('svg')?.getAttribute('data-ic')).filter((n, i, L) => !n || n === 'info' || L.indexOf(n) < i).map((n) => location.hash.slice(2) + ' ' + n)"))
        say(len(routes) > 15 and not miss, 'every icon in a button of %d pages has a movement %s' % (len(routes), sorted(miss))); say(not same, '%d icons carry the marker of charts and tables' % same); say(not tw, 'every tab of a page has an icon of its own %s' % sorted(tw))
        g.evaluate("location.hash = '#/model/F20-M04'"); g.wait_for_selector('.m3-tabs [data-t=wgt]', timeout=60000); g.wait_for_timeout(500); w = g.evaluate("(() => { const t = document.querySelector('.m3-tabs'); return [t.scrollWidth - t.clientWidth, t.children.length] })()"); say(w[0] <= 0 and w[1] > 4, 'the %d tabs of an area fit in the panel, %d px too wide' % (w[1], w[0]))
    if part == 'exec':
        g.wait_for_timeout(1500); L = g.evaluate("(() => ({ rang: LOG.rang, digits: LOG.digits, many: Object.entries(LOG.text).filter((x) => x[1].size > 1).map((x) => x[0] + ': ' + [...x[1]].join(' > ')), n: Object.keys(LOG.text).length, badge: document.querySelector('#hubBell .ui-badge').hidden ? 0 : +document.querySelector('#hubBell .ui-badge').textContent }))()")
        say(L['badge'] > 0 and L['rang'] > 1, 'the bell rang once with %d items to attend to' % L['badge']); say(L['digits'] > 4 and not L['many'], '%d numbers rolled in, and none of the %d ever read anything but its value %s' % (L['digits'], L['n'], L['many'][:3])); say(clean(), 'afterwards plain text again'); say(g.evaluate('LOG.jump') <= 1, 'the size of a number while it rolls and at rest: %s px apart' % g.evaluate('LOG.jump'))
        k = g.evaluate("(() => { const V = [...document.querySelectorAll('#main .ui-kpi__val')].filter((e) => e.offsetWidth); return [V.length, V.filter((e) => e.querySelector('.v2-u')).length, V.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)]; })()"); say(k[0] >= 5 and k[1] >= 3 and not k[2], 'the %d tiles keep number and unit apart (%d) and nothing is cut off %s' % tuple(k))
        g.mouse.move(5, 5); g.hover('#hubBell'); g.wait_for_timeout(160); say(playing('#hubBell') == 2, 'the bell rings under the pointer'); g.wait_for_timeout(700); say(playing('#hubBell') == 0, 'and comes to rest')
        n = g.evaluate('LOG.moved'); g.mouse.move(5, 5); g.wait_for_timeout(100); g.focus('#hubPrint'); g.keyboard.press('Tab'); g.wait_for_timeout(200); say(g.evaluate('LOG.moved') == n, 'moving on with the keyboard starts nothing')
        T = g.locator('.sx-tab:visible'); one = T.nth(0).inner_text(); n = g.evaluate('LOG.digits'); T.nth(1).click(); g.wait_for_timeout(120); k = g.evaluate('LOG.digits') - n; g.wait_for_timeout(700); T.nth(0).click(); g.wait_for_timeout(500); n = g.evaluate('LOG.digits'); T.nth(1).click(); g.wait_for_timeout(60); m = g.evaluate("(() => { const q = document.querySelector('mv-g'); if (!q) return 0; const r = q.getBoundingClientRect(), t = document.querySelector('.sx-tab[aria-selected=true]').getBoundingClientRect(); return [Math.round(r.left), Math.round(t.left)]; })()"); say(bool(m) and m[0] < m[1], 'the mark is on its way to the second tab %s' % m); g.wait_for_timeout(200); say(k > 2 and g.evaluate('LOG.digits') == n, 'a section that is opened for the first time rolls its numbers (%d), the second time not' % k)
        T.nth(2).click(); g.wait_for_timeout(30); T.nth(0).click(); g.wait_for_timeout(30); say(g.evaluate("document.querySelectorAll('mv-g').length") <= 1, 'a quick change keeps one mark'); say(clean(500) and g.evaluate("document.querySelector('.sx-tab[aria-selected=true]').innerText") == one, 'the mark is gone and the first tab is chosen')
        a = g.evaluate("document.querySelector('#exX svg').outerHTML")
        with g.expect_download(timeout=30000) as d: g.click('#exX')
        g.wait_for_timeout(250); say(g.evaluate("document.querySelector('#exX svg').getAttribute('data-ic')") == 'check', 'the file is saved (%s): tick on the button' % d.value.suggested_filename[:40]); g.wait_for_timeout(1700); say(g.evaluate("document.querySelector('#exX svg').outerHTML") == a, 'then its own icon again')
        s = '[data-action="theme"]'; i = lambda: g.evaluate("(s) => document.querySelector(s + ' svg').getAttribute('data-ic')", s); a = i(); n = g.evaluate('LOG.swap'); g.click(s); g.wait_for_function('(n) => LOG.swap > n', arg=n, timeout=8000); say(i() != a and g.evaluate('LOG.swap') == n + 1, 'day and night: %s turns into %s' % (a, i())); g.wait_for_timeout(400); g.click(s)
        g.evaluate("(() => { const b = document.querySelector('#hubBell .ui-badge'); LOG.rang = 0; b.textContent = String(+b.textContent + 1); })()"); g.wait_for_timeout(900); n = g.evaluate('LOG.rang'); g.evaluate("(() => { const b = document.querySelector('#hubBell .ui-badge'); LOG.rang = 0; b.textContent = String(+b.textContent - 1); })()"); g.wait_for_timeout(700); say(n == 2 and g.evaluate('LOG.rang') == 0, 'the bell rings when the number rises, not when it falls')
    if part == 'model':
        C.scope(g); model('F20-M04'); g.wait_for_timeout(700); L = lambda: g.evaluate("[...(LOG.text['|'] || [])]"); a = L(); say(len(a) == 1 and clean(300), 'the progress of the area rolls in and always reads %s' % a); n = g.evaluate('LOG.digits'); model('F20-M05'); k = g.evaluate('LOG.digits') - n; g.wait_for_timeout(700)
        say(len(L()) == 2 and L()[1] == g.evaluate("document.querySelector('.m3-big>b').textContent"), 'another area: %s' % L()); say(k > 1, '%d numbers of the panel rolled from the old area to the new one' % k); say(clean(200), 'plain text again')
        for s in ('.m3-mode [aria-pressed=false]', '.m3-tabs [data-t=areas][aria-pressed=false],.m3-tabs [data-t=stat][aria-pressed=false]', '.m3-tl [data-pl="1"]'):
            n = g.evaluate('LOG.ghosts'); g.locator(s).first.click(); g.wait_for_timeout(120); k = g.evaluate('LOG.ghosts') - n; say(k == 1 and clean(700), 'the mark glides: ' + s)
        g.mouse.move(700, 5); g.wait_for_timeout(100); n = 0
        for s in ('expo', 'rule', 'sec', 'cut', 'clash', 'home'):
            g.hover('.m3 [data-x=%s]' % s); g.wait_for_timeout(130); n += playing('.m3 [data-x=%s]' % s) > 0
        say(n == 6, 'the tools of the model move under the pointer (%d of 6)' % n); g.evaluate("LOG.moved = 0"); g.click('.m3 [data-x=expo]'); g.wait_for_timeout(60); say(g.evaluate("document.querySelectorAll('mv-p').length") == 1, 'one ring leaves the exposure button when it is switched on'); say(clean(800), 'and is gone')
        fit = "(() => { const y = document.querySelector('.m3-say'), t = y ? y.getBoundingClientRect().top : 0; return t && Math.min(...[...document.querySelectorAll('.m3-kit button[data-x]')].map((b) => Math.round(t - b.getBoundingClientRect().bottom))); })()"; R = []
        for h in (800, 730): g.set_viewport_size({'width': 1536, 'height': h}); g.wait_for_timeout(500); R.append(g.evaluate(fit))
        g.set_viewport_size({'width': 1536, 'height': 800}); say(min(R) > 0, 'while the status is spoken all seven tools stay above its strip, %s px free' % R)
        with g.expect_download(timeout=30000): g.click('.m3 [data-x=save]') if g.locator('.m3 [data-x=save]:visible').count() else g.evaluate("document.querySelector('.m3 [data-x=save]').click()")
        g.click('.m3 [data-x=play]'); g.wait_for_timeout(500); n = g.evaluate('LOG.digits'); g.wait_for_timeout(1200); say(g.evaluate('LOG.digits') - n <= 1, 'digits do not roll while the schedule is played'); g.click('.m3 [data-x=play]'); say(clean(1000), 'nothing stays behind')
    if part == 'touch':
        g.wait_for_timeout(1500); g.evaluate('LOG.moved = 0'); g.tap('#hubBell'); g.wait_for_timeout(120); say(playing('#hubBell') == 2, 'a finger on the bell rings it'); g.keyboard.press('Escape'); g.wait_for_timeout(700); T = g.locator('.sx-tab:visible'); T.nth(1).tap(); g.wait_for_timeout(60); say(g.evaluate('LOG.ghosts') == 1, 'the mark of the tab glides'); say(clean(700), 'nothing stays behind')
        say(g.evaluate("document.documentElement.scrollWidth <= innerWidth"), 'the page is as wide as the screen')
    if part == 'still':
        g.wait_for_timeout(800); g.hover('#hubBell'); g.wait_for_timeout(150); g.locator('.sx-tab:visible').nth(1).click(); g.wait_for_timeout(150); g.click('[data-action="theme"]'); g.wait_for_timeout(200); model('F20-M04'); g.hover('.m3 [data-x=rule]'); g.wait_for_timeout(200)
        n = g.evaluate("[LOG.rang, LOG.digits, LOG.ghosts, document.querySelectorAll('mv-n,mv-g,mv-p').length]"); say(n == [0, 0, 0, 0], 'reduce motion: nothing rings, rolls or glides %s' % n)
        with g.expect_download(timeout=30000): g.evaluate("location.hash = '#/executive'"); g.wait_for_selector('#exX', state='visible', timeout=30000); g.click('#exX')
        say(g.evaluate("document.querySelector('#exX svg').getAttribute('data-ic')") == 'check', 'the tick for a saved file is still shown')
    if part in ('exec', 'model', 'touch'): k = g.evaluate('[LOG.ghosts, LOG.blank, LOG.blink]'); say(k[0] > 0 and k[1:] == [0, 0], '%d gliding marks: %d look different from their button, %d blink at the end' % tuple(k)); k = g.evaluate('LOG.font.slice(0, 4)'); say(not k, 'a digit on its way has the font and the colour of its number %s' % k)
    say(not err, 'no errors on the page %s' % err[:2]); b.close()
print('failed: %d' % bad); sys.exit(1 if bad else 0)
