"""Release 1.4 checks. Carried over from 1.3: clean landing, tidy grids (no holes, uniform tiles, illustrated fillers), classic
dual-axis S-curve, wording, overflow, console. New in 1.4: construction scene (no ships), Executive contract progress board
and variance trend matrix (true to the data, fits every width, tooltips, drill-through by mouse and keyboard), styled Excel
exports (structure lint, cell-by-cell data integrity, formats and colours). Prints one PASS / FAIL line per check.
usage: python -I p6_v14_check.py <hub_test.html> <mockapi.py> <dataset> [out.json]   (python = the venv with playwright + openpyxl)"""
import datetime, json, pathlib, re, shutil, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from p6_common import *
HERE = pathlib.Path(__file__).resolve().parent
from playwright.sync_api import sync_playwright
hub, mock, ds = sys.argv[1:4]; out = sys.argv[4] if len(sys.argv) > 4 else None
URL = pathlib.Path(hub).resolve().as_uri()
srv = start_mock(mock, ds, str(P6 / 'build' / 'mock.log'))
R = {'console': [], 'landing': {}, 'scurve': {}, 'grids': {}, 'mobile': {}, 'exec': {}, 'xlsx': {}, 'scene': {}}
XD = P6 / 'build' / 'q14check'
BAD = r'DUMMY|DEMONSTRATION|\bP[3-7]\b|Write API|\bSoon\b|planned for|coming soon|prototype|mock-?up|in focus'
ROUTES = ['executive', 'progress', 'schedule', 'engineering', 'procurement', 'yard', 'weight', 'marine', 'onshore', 'completion', 'interface', 'manpower', 'productivity', 'input', 'reports']
WIDTHS = [1440, 1280, 1024, 820, 390]
OK = []


def check(name, cond, detail=''):
    OK.append((name, bool(cond), detail))


GRID = r'''() => {
  const main = document.querySelector('#main'), out = [];
  const vis = el => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.offsetWidth > 0 };
  main.querySelectorAll('.ui-kpis, .ui-grid').forEach(g => {
    if (!vis(g)) return;
    const gap = parseFloat(getComputedStyle(g).columnGap) || 0, gw = g.clientWidth;
    const kids = [...g.children].filter(vis).map(c => { const ox = c.offsetParent === g ? 0 : g.offsetLeft, oy = c.offsetParent === g ? 0 : g.offsetTop;
      return { t: c.offsetTop - oy, l: c.offsetLeft - ox, w: c.offsetWidth, fill: c.classList.contains('v2-fill'), aria: c.getAttribute('aria-hidden'),
               scene: !!c.querySelector('.v2-scene svg') } });
    const rows = {};
    kids.forEach(k => { const key = Object.keys(rows).find(t => Math.abs(t - k.t) < 3); const t = key !== undefined ? key : k.t; (rows[t] = rows[t] || []).push(k) });
    let holes = 0; const shape = [];
    Object.keys(rows).sort((a, b) => a - b).forEach(t => { const ks = rows[t].sort((a, b) => a.l - b.l), last = ks[ks.length - 1];
      let inner = 0; for (let i = 1; i < ks.length; i++) inner = Math.max(inner, ks[i].l - (ks[i - 1].l + ks[i - 1].w) - gap);
      if (ks[0].l > 2 || gw - (last.l + last.w) > 2 || inner > 2) holes++;
      shape.push(ks.map(k => (k.fill ? 'F' : '') + k.w).join(' ')) });
    const real = kids.filter(k => !k.fill), fills = kids.filter(k => k.fill), kp = g.classList.contains('ui-kpis');
    out.push({ kind: kp ? 'kpis' : 'grid', w: gw, holes, shape, fills: fills.length,
               fillOk: fills.every(f => f.aria === 'true' && f.scene),
               spread: kp && real.length ? Math.max(...real.map(k => k.w)) - Math.min(...real.map(k => k.w)) : 0 });
  });
  return { groups: out, strips: main.querySelectorAll('.v2-strip').length, stripScenes: main.querySelectorAll('.v2-strip .v2-scene svg').length,
           digests: [...main.querySelectorAll('.v2-dg')].map(d => (d.closest('.ui-card').querySelector('h2, h3') || {}).textContent),
           over: document.scrollingElement.scrollWidth - innerWidth }
}'''

SC = r'''() => { const s = document.querySelector('#pgS'), card = s.closest('.ui-card'), svgs = s.querySelectorAll('.ch-plot svg'), A = (window.HUB.v2 || {}).scAxis;
  const box = e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom] };
  const hit = (a, b) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
  const axt = [...s.querySelectorAll('.v2-axt text')], labs = [...s.querySelectorAll('.v2-axl, .v2-axr')];
  return { plots: svgs.length, title: card.querySelector('h2').textContent, sub: (card.querySelector('.ui-card__hd p') || {}).textContent,
           axl: [...s.querySelectorAll('.v2-axl')].map(e => e.textContent), axr: [...s.querySelectorAll('.v2-axr')].map(e => e.textContent),
           axt: axt.map(e => e.textContent), halos: s.querySelectorAll('.v2-halo').length, lines: s.querySelectorAll('.v2-lines path:not(.v2-halo)').length,
           old: s.querySelectorAll('.v2-plbl, .v2-area, .v2-sep').length, bands: s.querySelectorAll('.v2-hot').length,
           phaseRects: s.querySelectorAll('[class^="v2-ph-"]').length, chip: (s.querySelector('.v2-dd-chip text') || {}).textContent,
           axis: A, collide: axt.some(t => labs.some(l => hit(box(t), box(l)))), rows: s.querySelectorAll('.ch-table tbody tr').length,
           legend: [...s.querySelectorAll('.ch-legend li')].map(l => l.textContent || '|') } }'''
SHIPS = r'ship|hull|sc-sea|wave|vessel|boat|tug|buoy|sail|ocean|tide'
SCENE = r"""(re) => { const s = [...document.querySelectorAll('.v2-scene svg')], all = s.flatMap(v => [...v.querySelectorAll('[class]')].map(e => e.getAttribute('class')));
  const has = c => s.some(v => v.querySelector(c));
  const arm = document.querySelector('.v2-scene .sc-arm, .v2-scene .sc-boom');
  return { scenes: s.length, hidden: s.every(v => v.getAttribute('aria-hidden') === 'true'), ships: all.filter(c => new RegExp(re, 'i').test(c)).slice(0, 5),
           site: ['.sc-tank', '.sc-flame', '.sc-boom', '.sc-spmt', '.sc-scaf', '.sc-sphere', '.sc-pipe'].filter(has),
           anim: arm ? getComputedStyle(arm).animationName : null } }"""
EXEC = r"""() => {
  const H = window.HUB, sc = H.scope || 'ALL', f = H.exec && H.exec._p && H.exec._p[sc], pc = (f && f.per_contract) || {};
  const c1 = document.querySelector('#e-pc').closest('.ui-card'), c2 = document.querySelector('#e-pct').closest('.ui-card');
  const rows = [...c1.querySelectorAll('.v2-cb__row')].map(b => {
    const k = b.getAttribute('data-k'), d = pc[k] || {}, tr = b.querySelector('.v2-cb__trk').getBoundingClientRect(),
      ac = b.querySelector('.v2-cb__act').getBoundingClientRect(), pl = b.querySelector('.v2-cb__pl').getBoundingClientRect();
    return { k, a: parseFloat(b.style.getPropertyValue('--a')), p: parseFloat(b.style.getPropertyValue('--p')), da: d.actual, dp: d.plan,
      val: parseFloat(b.querySelector('.v2-cb__val').textContent), actW: tr.width ? ac.width / tr.width : null,
      plX: tr.width ? (pl.left + pl.width / 2 - tr.left) / tr.width : null, aria: b.getAttribute('aria-label') || '' } });
  const t = c2.querySelector('.v2-vm__t'), w = c2.querySelector('.v2-vm__wrap'), r1 = c1.getBoundingClientRect(), r2 = c2.getBoundingClientRect();
  return { t1: c1.querySelector('h2').textContent, t2: c2.querySelector('h2').textContent,
    kit: [getComputedStyle(document.querySelector('#e-pc')).display, getComputedStyle(document.querySelector('#e-pct')).display],
    n: Object.keys(pc).filter(k => pc[k] && pc[k].plan != null).length, rows,
    mrows: t ? t.querySelectorAll('tbody tr').length : 0, weeks: t ? t.querySelectorAll('thead th.v2-vm__w').length : 0,
    cells: t ? t.querySelectorAll('.v2-vm__c').length : 0, caption: t && t.querySelector('caption') ? t.querySelector('caption').textContent : '',
    ramp: c2.querySelectorAll('.v2-vm__ramp > *').length, ro: c2.querySelectorAll('.v2-vm__ro-b').length,
    over: w ? w.scrollWidth - w.clientWidth : -1, side: Math.abs(r1.top - r2.top) < 2, h: [Math.round(r1.height), Math.round(r2.height)],
    xbtn: !!c2.querySelector('[data-v2x]') } }"""
WRAP = """() => { if (window.__q14) return; window.__q14 = 1; const b = ADH.xlsx.book;
  ADH.xlsx.book = function (sheets, opts) { window.__lastBook = JSON.stringify(sheets.map(s => ({ name: s.name, cols: (s.cols || []).map(c => c.label), rows: s.rows || [] }))); return b.apply(this, arguments); }; }"""
TIP = '() => { const t = document.querySelector("#ui-tip"); return t && !t.hidden ? t.innerText.replace(/\\n/g, " | ") : null }'


def login(page):
    page.goto(URL); page.wait_for_selector('#lgUser', state='visible')
    page.fill('#lgUser', 'ald-pcm'); page.fill('#lgPin', pins()['ald-pcm']); page.click('#lgBtn')
    page.wait_for_selector('#main[data-ready]', timeout=120000); page.wait_for_timeout(600)


def go(page, r, q='', wait=450):
    page.evaluate('([r, q]) => { document.querySelector("#main").removeAttribute("data-ready"); location.hash = "#/" + r + q }', [r, q])
    page.wait_for_selector('#main[data-ready]', timeout=120000); page.wait_for_timeout(wait)


try:
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        # ---------------- landing (desktop + phone)
        for name, size, mob in [('d1366', {'width': 1366, 'height': 657}, False), ('d1440', {'width': 1440, 'height': 900}, False), ('m390', {'width': 390, 'height': 844}, True)]:
            ctx = br.new_context(viewport=size, is_mobile=mob, has_touch=mob); page = ctx.new_page(); fonts(page)
            page.on('pageerror', lambda e: R['console'].append(['pageerror(landing)', str(e)[:300]]))
            page.goto(URL); page.wait_for_selector('#lgUser', state='visible'); page.wait_for_timeout(1500)
            R['landing'][name] = page.evaluate('''() => ({ text: document.querySelector('#hubLogin').innerText, glass: document.querySelectorAll('.v2-land .v2-glass').length,
                facts: (() => { const f = document.querySelector('.v2-land__facts'); return f ? f.offsetHeight : 0 })(),
                status: document.querySelector('.v2-land__status').innerText.replace(/\\n/g, ' | '), sh: document.documentElement.scrollHeight, vh: innerHeight,
                over: document.scrollingElement.scrollWidth - innerWidth })''')
            R['scene']['landing ' + name] = page.evaluate(SCENE, SHIPS)
            ctx.close()
        for name, Sx in R['scene'].items():
            check('%s: construction site scene (no ships), decorative only' % name, Sx['scenes'] >= 1 and Sx['hidden'] and not Sx['ships'] and len(Sx['site']) >= 5,
                  'site %s ships %s' % (Sx['site'], Sx['ships']))
        src = pathlib.Path(hub).read_text(encoding='utf-8')
        cls = sorted(set(c for c in re.findall(r'sc-[a-z0-9-]+', src) if re.search(SHIPS, c)))
        check('build: no ship / sea illustration classes left in the file', not cls, str(cls[:6]))
        for name, L in R['landing'].items():
            check('landing %s: v1.2 overlay cards gone (asset in focus, cut-off, live data)' % name, not re.search(r'in focus|turret|Next weekly cut-off|Live data', L['text'], re.I) and L['glass'] == 0)
            check('landing %s: fits one screen, no sideways scroll' % name, L['sh'] <= L['vh'] and L['over'] <= 0, '%d/%d' % (L['sh'], L['vh']))
            check('landing %s: status line shows release 1.4' % name, 'Release 1.4' in L['status'], L['status'])
        # ---------------- desktop: S-curve
        ctx = br.new_context(**VPS['desktop']); page = ctx.new_page(); fonts(page)
        page.on('console', lambda m: m.type in ('error', 'warning') and R['console'].append([m.type, m.text[:300]]))
        page.on('pageerror', lambda e: R['console'].append(['pageerror', str(e)[:300]]))
        login(page)
        # ---------------- executive: contract progress board + variance trend matrix
        page.wait_for_selector('.v2-cb', timeout=20000); page.wait_for_selector('.v2-vm__t', timeout=20000); page.wait_for_timeout(900)
        E = R['exec']['1440'] = page.evaluate(EXEC)
        R['scene']['executive hero 1440'] = page.evaluate(SCENE, SHIPS)
        check('exec: board and matrix replace the plain chart and table', E['t1'] == 'Physical progress by contract' and E['t2'] == 'Variance trend by contract' and E['kit'] == ['none', 'none'], '%s | %s' % (E['t1'], E['t2']))
        check('exec: one board row and one matrix row per contract (%d)' % E['n'], E['n'] > 0 and len(E['rows']) == E['n'] == E['mrows'], '%d / %d / %d' % (E['n'], len(E['rows']), E['mrows']))
        dev = [(r['k'], r['a'], r['da'], r['val'], r['actW'], r['plX']) for r in E['rows'] if r['da'] is None or abs(r['a'] - min(1, max(0, r['da']))) > 1e-3 or abs(r['p'] - min(1, max(0, r['dp']))) > 1e-3
               or abs(r['val'] - r['da'] * 100) > 0.051 or abs(r['actW'] - r['a']) > 0.02 or abs(r['plX'] - r['p']) > 0.02]
        check('exec board: bars, plan markers and figures match the data', not dev, str(dev[:3]))
        check('exec board: every row has a full spoken summary', all('actual' in r['aria'] and 'plan' in r['aria'] and 'SPI' in r['aria'] for r in E['rows']))
        check('exec matrix: weeks x contracts cells, legend, read-out, caption, export', E['weeks'] >= 3 and E['cells'] == E['weeks'] * E['mrows'] and E['ramp'] >= 9 and E['ro'] == 3 and E['caption'] and E['xbtn'],
              'weeks %d cells %d ramp %d ro %d' % (E['weeks'], E['cells'], E['ramp'], E['ro']))
        check('exec: board and matrix cards line up (equal height side by side)', E['side'] and abs(E['h'][0] - E['h'][1]) <= 2, str(E['h']))
        def glide(loc):                                    # as a person does it: scroll, settle, then move onto the mark
            loc.scroll_into_view_if_needed(); page.wait_for_timeout(450); bb = loc.bounding_box()
            page.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, steps=6); page.wait_for_timeout(300)
            return page.evaluate(TIP)
        tipM = glide(page.locator('.v2-vm__c').nth(E['weeks'] - 1)); tipB = glide(page.locator('.v2-cb__trk').first)
        page.mouse.move(2, 2)
        R['exec']['tips'] = [tipM, tipB]
        check('exec: tooltips on matrix cells and board bars', bool(tipM) and 'week' in tipM.lower() and bool(tipB) and 'Actual' in tipB and 'Plan' in tipB, '%s || %s' % ((tipM or '')[:70], (tipB or '')[:70]))
        k0 = E['rows'][0]['k']
        page.locator('.v2-cb__row').first.click(); page.wait_for_selector('#main[data-ready^="progress"]', timeout=60000)
        nav1 = page.evaluate('() => [location.hash, window.HUB.scope]')
        page.evaluate('() => window.HUB.setScope("ALL")'); go(page, 'executive', wait=900)
        page.wait_for_selector('#main[data-ready^="executive"] .v2-vm__t tbody tr', timeout=60000); page.wait_for_timeout(300)
        k1 = page.evaluate('() => document.querySelectorAll(".v2-vm__t tbody tr")[1].getAttribute("data-k")')
        page.focus('.v2-vm__t tbody tr:nth-child(2)'); page.keyboard.press('Enter'); page.wait_for_selector('#main[data-ready^="progress"]', timeout=60000)
        nav2 = page.evaluate('() => [location.hash, window.HUB.scope]')
        page.evaluate('() => window.HUB.setScope("ALL")')
        R['exec']['nav'] = [nav1, nav2, k0, k1]
        check('exec: board click and matrix Enter open that contract\'s S-curve', nav1[0].startswith('#/progress') and nav1[1] == k0 and nav2[0].startswith('#/progress') and nav2[1] == k1, str(R['exec']['nav']))
        # ---------------- exports: styled writer on a matrix, two kit tables and a multi-sheet report
        shutil.rmtree(XD, ignore_errors=True); XD.mkdir(parents=True)
        page.evaluate(WRAP)
        TAG = '''([sel, h]) => { const b = [...document.querySelectorAll(sel)].find(x => x.offsetParent && (!h || (((x.closest('.ui-card') || document).querySelector('h2') || {}).textContent || '').includes(h)));
          document.querySelectorAll('[data-q14c]').forEach(x => x.removeAttribute('data-q14c')); if (b) b.setAttribute('data-q14c', '1'); return !!b }'''
        def grab(nm, sel, h=''):
            assert page.evaluate(TAG, [sel, h]), 'no export button: %s %s' % (sel, h)
            with page.expect_download(timeout=60000) as dl:
                page.click('[data-q14c]')
            d = dl.value; d.save_as(str(XD / (nm + '.xlsx'))); (XD / (nm + '.json')).write_text(page.evaluate('() => window.__lastBook || "null"'))
            return d.suggested_filename
        go(page, 'executive', wait=900); page.wait_for_selector('#main[data-ready^="executive"] .v2-vm [data-v2x]', timeout=60000); page.wait_for_timeout(300)
        X = R['xlsx']; X['installed'] = page.evaluate('() => !!(ADH.xlsx._v2 && ADH.xlsx._kitBook)')
        X['files'] = [grab('matrix', '.v2-vm [data-v2x]'), grab('facility', '#e-fac [data-x]')]
        go(page, 'schedule', wait=900); page.wait_for_selector('#main[data-ready^="schedule"]', timeout=60000)
        X['files'].append(grab('critical', '#main [data-x]', 'Critical'))
        go(page, 'reports', wait=700); page.wait_for_selector('#main[data-ready^="reports"]', timeout=60000)
        X['files'].append(grab('report', '#main button[data-x]', 'Manpower'))
        lint = subprocess.run([sys.executable, '-I', str(HERE / 'xl_lint.py'), str(XD)], capture_output=True, text=True).stdout
        integ = subprocess.run([sys.executable, '-I', str(HERE / 'xl_integrity.py'), str(XD)], capture_output=True, text=True).stdout
        X['lint'], X['integrity'] = lint.strip().splitlines()[-1:], integ.strip().splitlines()[-1:]
        check('xlsx: styled writer installed, kit writer kept as fallback', X['installed'])
        check('xlsx: %d exports pass the OOXML structure lint' % len(X['files']), 'files with problems: 0' in lint, lint.strip()[-300:])
        check('xlsx: every exported value equals what the hub sent', 'files with differences: 0' in integ, integ.strip()[-300:])
        from openpyxl import load_workbook
        wm, wf, wc, wr = [load_workbook(XD / (n + '.xlsx')) for n in ('matrix', 'facility', 'critical', 'report')]
        m = wm.active; fc = wf.active; cr = wc.active
        hd = [c.value for c in m[3]]; wk = [j for j, h in enumerate(hd) if re.match(r'^W\d+\n', str(h or ''))]
        fmt = {m.cell(4, j + 1).number_format for j in wk}
        fills = {m.cell(i, j + 1).fill.fgColor.rgb for i in range(4, 4 + E['n']) for j in wk}
        X['matrix'] = {'title': m['A1'].value, 'weeks': len(wk), 'fmt': sorted(fmt), 'fills': len(fills), 'freeze': m.freeze_panes, 'filter': m.auto_filter.ref}
        check('xlsx matrix: title band, 12 weeks, signed pp format, diverging fills, frozen panes, filter',
              str(m['A1'].value).startswith('ADH PMIS Hub · Variance trend') and m['A1'].fill.fgColor.rgb != '00000000' and len(wk) == 12 and fmt == {'+0.0;-0.0;0.0'} and len(fills) >= 3 and m.freeze_panes and m.auto_filter.ref,
              str(X['matrix']))
        spi = [fc.cell(i, 2) for i in range(4, fc.max_row + 1) if isinstance(fc.cell(i, 2).value, (int, float))]
        X['facility'] = {'spi': len(spi), 'coloured': sum(1 for c in spi if c.fill.fill_type == 'solid' and c.font.b), 'fmt': sorted({c.number_format for c in spi})}
        check('xlsx table: traffic-light colours and index format carried over from the screen', spi and X['facility']['coloured'] == len(spi) and X['facility']['fmt'] == ['0.00'], str(X['facility']))
        dcol = [j for j, c in enumerate(cr[3]) if re.search(r'finish', str(c.value or ''), re.I)]
        dts = [cr.cell(i, j + 1).value for i in range(4, min(cr.max_row, 60)) for j in dcol if cr.cell(i, j + 1).value is not None]
        X['critical'] = {'rows': cr.max_row, 'dateCols': len(dcol), 'dates': len(dts), 'realDates': sum(isinstance(d, datetime.datetime) for d in dts)}
        check('xlsx table: dates are real dates (sortable, filterable)', dts and X['critical']['realDates'] == len(dts), str(X['critical']))
        X['report'] = {'sheets': wr.sheetnames, 'titles': [ws['A1'].value for ws in wr.worksheets][:3]}
        check('xlsx report: readable sheet names, one title per sheet, no repeats', len(wr.sheetnames) > 1 and all(n == n.strip() and '  ' not in n for n in wr.sheetnames)
              and all(t and len(set(t.split(' · '))) == len(t.split(' · ')) for t in X['report']['titles']), str(X['report'])[:200])
        page.evaluate('() => window.HUB.setScope("ALL")')
        go(page, 'progress', wait=700)
        S = R['scurve']
        S['all'] = page.evaluate(SC)
        page.locator('#pgS .ch-plot').scroll_into_view_if_needed(); page.wait_for_timeout(300)
        bb = page.locator('#pgS .ch-plot').bounding_box()
        page.mouse.move(bb['x'] + bb['width'] * 0.45, bb['y'] + bb['height'] * 0.5); page.wait_for_timeout(220)
        S['tip_past'] = page.evaluate(TIP)
        page.mouse.move(bb['x'] + bb['width'] * 0.7, bb['y'] + bb['height'] * 0.5); page.wait_for_timeout(220)
        S['tip_future'] = page.evaluate(TIP)
        page.mouse.move(2, 2)
        for r in ('12m', '6m'):
            page.click('.v2-sc-range button[data-r="%s"]' % r); page.wait_for_timeout(300)
            S[r] = page.evaluate(SC)
        page.click('.v2-sc-range button[data-r="all"]'); page.wait_for_timeout(200)
        go(page, 'progress', '?phase=C', wait=600)
        S['phaseC'] = page.evaluate(SC)
        a = S['all']
        check('S-curve: one plot (columns + lines together)', a['plots'] == 1 and S['12m']['plots'] == 1)
        check('S-curve: right axis 0-100 % on shared gridlines', a['axr'] == ['0%', '25%', '50%', '75%', '100%'] and len(a['axl']) == 5, '%s | %s' % (a['axl'], a['axr']))
        check('S-curve: two axis titles with keys, no collision', len(a['axt']) == 2 and not a['collide'], ' / '.join(a['axt']))
        check('S-curve: lines haloed over the columns (3 lines)', a['halos'] == 3 and a['lines'] >= 3, 'halos %d lines %d' % (a['halos'], a['lines']))
        check('S-curve: old two-panel parts gone', a['old'] == 0)
        for k in ('all', '12m', '6m', 'phaseC'):
            p = (S[k]['axis'] or {}).get('peak', 0)
            check('S-curve %s: tallest column 60-94 %% of the plot' % k, 0.6 <= p <= 0.94, 'peak %.2f step %s' % (p, (S[k]['axis'] or {}).get('step')))
        check('S-curve: tooltips (actual side + forecast side)', bool(S['tip_past']) and bool(S['tip_future']) and 'cumulative' in (S['tip_past'] or '').lower(), (S['tip_past'] or '')[:90])
        check('S-curve: data-date chip', bool(a['chip']) and 'Data date' in a['chip'], a['chip'])
        # ---------------- every route x width: holes, uniform tiles, fillers, wording, overflow
        G = R['grids']
        for w in WIDTHS:
            page.set_viewport_size({'width': w, 'height': 900 if w > 500 else 844})
            for r in ROUTES:
                go(page, r, wait=450)
                g = page.evaluate(GRID); g['bad'] = page.evaluate('(b) => document.body.innerText.match(new RegExp(b, "g")) || []', BAD)
                if r == 'executive':
                    page.wait_for_selector('#main[data-ready^="executive"] .v2-vm__t', timeout=20000); page.wait_for_timeout(350); R['exec'][str(w)] = page.evaluate(EXEC)
                G['%d/%s' % (w, r)] = g
        holes = [(k, i) for k, g in G.items() for i, x in enumerate(g['groups']) if x['holes']]
        spread = [(k, x['spread']) for k, g in G.items() for x in g['groups'] if x['spread'] > 1.5]
        fbad = [k for k, g in G.items() for x in g['groups'] if x['fills'] and not x['fillOk']]
        strips = [(k, g['strips']) for k, g in G.items() if g['strips'] > 2 or g['stripScenes'] != g['strips']]
        over = [(k, g['over']) for k, g in G.items() if g['over'] > 0]
        bad = [(k, g['bad']) for k, g in G.items() if g['bad']]
        nF = sum(x['fills'] for g in G.values() for x in g['groups'])
        check('grids: no holes on %d routes x %d widths' % (len(ROUTES), len(WIDTHS)), not holes, str(holes[:6]))
        check('grids: KPI tiles keep one uniform width (no stretching)', not spread, str(spread[:6]))
        check('grids: fillers are illustrations, hidden from screen readers (%d fillers)' % nF, not fbad, str(fbad[:6]))
        check('grids: at most 2 illustrated strips per page', not strips, str(strips[:6]))
        check('pages: no sideways scroll', not over, str(over[:6]))
        check('pages: no leftover demo / "in focus" wording', not bad, str(bad[:6]))
        ew = {w: (R['exec'][str(w)]['weeks'], R['exec'][str(w)]['over']) for w in WIDTHS}
        check('exec matrix: at least 3 weeks and no sideways scroll at every width', all(a >= 3 and o <= 0 for a, o in ew.values()), str(ew))
        eh = {w: R['exec'][str(w)]['h'] for w in WIDTHS if R['exec'][str(w)]['side']}
        check('exec: cards equal height wherever they sit side by side', all(abs(a - b) <= 2 for a, b in eh.values()), str(eh))
        ctx.close()
        # ---------------- phone
        ctx = br.new_context(**VPS['mobile']); page = ctx.new_page(); fonts(page)
        page.on('pageerror', lambda e: R['console'].append(['pageerror(m)', str(e)[:300]]))
        login(page)
        go(page, 'progress', wait=700)
        M = R['mobile']; M['scurve'] = page.evaluate(SC)
        M['shell'] = page.evaluate('() => ({ tabbar: getComputedStyle(document.querySelector("#v2Tabbar")).display, over: document.scrollingElement.scrollWidth - innerWidth })')
        check('phone S-curve: axis titles clear of labels', not M['scurve']['collide'] and M['scurve']['plots'] == 1, ' / '.join(M['scurve']['axt']))
        check('phone: tab bar shown, no sideways scroll', M['shell']['tabbar'] != 'none' and M['shell']['over'] <= 0)
        ctx.close()
        br.close()
finally:
    srv.terminate()
check('console: no errors or warnings', not R['console'], str(R['console'][:4]))
for n, ok, d in OK:
    print('%s  %s%s' % ('PASS' if ok else 'FAIL', n, ('  · ' + d) if d and (not ok or len(d) < 120) else ''))
print('%d / %d checks passed' % (sum(1 for _, ok, _ in OK if ok), len(OK)))
R['checks'] = OK
if out: json.dump(R, open(out, 'w'), indent=1)
