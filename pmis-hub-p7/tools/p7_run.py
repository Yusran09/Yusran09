"""P7 route run: render every route (the P6 pages and the cost layer) on the local mock Web App and collect console errors,
overflow, stray text (undefined / NaN / development wording / rule IDs), KPI strip count, state panels and full-page screenshots.
usage: python -I p7_run.py <hub.html> <dataset> <outdir> [modes]        modes: comma list of d-light,d-dark,m-light,m-dark
env:   P7_ROUTES='cost;evm'  run these routes only
       P7_MOCK=strict        use tools/p5_mockapi.py (default: lenient, the P6 mock)
Writes <outdir>/run.json and one screenshot per route and mode. The hub test copy points at localhost only."""
import json, os, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from p7_common import MOCKS, VPS, fonts, go, login, start_mock, test_copy  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

hub, ds, outd = sys.argv[1:4]
modes = (sys.argv[4] if len(sys.argv) > 4 else 'd-light,d-dark,m-light').split(',')
OUT = pathlib.Path(outd); OUT.mkdir(parents=True, exist_ok=True)
URL = pathlib.Path(test_copy(hub, str(OUT / 'hub_test.html'))).resolve().as_uri()
srv = start_mock(MOCKS[os.environ.get('P7_MOCK', 'lenient')], ds, str(OUT / 'mock.log'))
P7R = ['cost', 'evm', 'ca', 'cashflow', 'change', 'risk', 'impact', 'reports', 'reports?r=p7-cost', 'reports?r=p7-evm', 'reports?r=p7-impact',
       'reports?r=p7-cash', 'reports?r=p7-mpw', 'manpower', 'productivity']
P6R = ['executive', 'progress', 'schedule', 'engineering', 'procurement', 'yard', 'weight', 'marine', 'onshore', 'completion', 'interface', 'input']
ROUTES = os.environ['P7_ROUTES'].split(';') if os.environ.get('P7_ROUTES') else P7R + P6R
BAD = (r'\bundefined\b|\bNaN\b|\bnull\b|\[object|Infinity|DUMMY|DEMONSTRATION|\bP[3-8]\b|\bSoon\b|coming soon|prototype|mock-?up|synthetic'
       r'|\b[DSRX]-\d\d\b|TODO|fixture')
PROBE = r'''(bad) => {
  const main = document.querySelector('#main'), t = main.innerText;
  const hits = []; const re = new RegExp(bad, 'g'); let m; while ((m = re.exec(t)) && hits.length < 12) hits.push(t.slice(Math.max(0, m.index - 50), m.index + 40).replace(/\n/g, ' ⏎ '));
  const vis = el => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().width > 0 };
  const over = [...main.querySelectorAll('.ui-card, .ui-kpi, .p7-cut, .p7-mini, .p7-var, .p7-rpt section')].filter(vis).filter(e => e.scrollWidth - e.clientWidth > 2 && !e.closest('.ui-tbl__wrap'))
    .slice(0, 8).map(e => (e.className + '').slice(0, 40) + ' ' + ((e.querySelector('h2,h3,h4') || {}).textContent || '').slice(0, 40) + ' +' + (e.scrollWidth - e.clientWidth));
  const kp = [...main.querySelectorAll('.ui-kpis')].filter(vis).length;
  const states = [...main.querySelectorAll('.ui-state')].filter(vis).map(s => s.innerText.replace(/\n/g, ' | ').slice(0, 120));
  const err = [...main.querySelectorAll('.ui-state[data-state="error"], .ui-err, .hub-err')].filter(vis).map(s => s.innerText.slice(0, 160));
  const svgs = [...main.querySelectorAll('svg')].filter(vis).length;
  const empty = [...main.querySelectorAll('.ui-card__bd')].filter(vis).filter(b => !b.innerText.trim() && !b.querySelector('svg, canvas, img, table')).map(b => ((b.closest('.ui-card').querySelector('h2') || {}).textContent || '').slice(0, 60));
  return { title: (main.querySelector('.ui-page-hd h2, .ui-page-hd h1') || {}).textContent, hits, over, kp, states, err, svgs, empty,
           pageOver: document.scrollingElement.scrollWidth - innerWidth, h: document.scrollingElement.scrollHeight,
           cards: main.querySelectorAll('.ui-card').length };
}'''

RES = {}
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        for mode in modes:
            dev, theme = mode.split('-')
            ctx = br.new_context(**VPS['desktop' if dev == 'd' else 'mobile'], color_scheme='dark' if theme == 'dark' else 'light')
            page = ctx.new_page(); fonts(page); LOG = []
            page.on('console', lambda m: m.type in ('error', 'warning') and LOG.append([m.type, m.text[:300]]))
            page.on('pageerror', lambda e: LOG.append(['pageerror', str(e)[:400]]))
            login(page, URL)
            page.evaluate('(t) => { if (window.ADH && ADH.theme && ADH.theme.set) ADH.theme.set(t); else document.documentElement.setAttribute("data-theme", t) }', theme)
            for r in ROUTES:
                rr = r
                if r == 'ca':   # a control account page needs an ID: take the second one in the model
                    rr = 'ca/' + page.evaluate('async () => { const M = await HUB.p7.model(); return M.rca_ids }')[1]
                n0 = len(LOG)
                t_out = go(page, rr, 1600)
                if t_out:
                    LOG.append(['timeout', rr + ' ' + t_out])
                pr = page.evaluate(PROBE, BAD)
                pr['console'] = LOG[n0:]
                RES['%s %s' % (mode, rr)] = pr
                page.screenshot(path=str(OUT / ('%s_%s.png' % (mode, re.sub(r'[^a-z0-9]+', '_', rr)))), full_page=True)
                flag = (('ERR ' if pr['console'] or pr['err'] else '') + ('OVER ' if pr['pageOver'] > 0 or pr['over'] else '') + ('TXT ' if pr['hits'] else '')
                        + ('KP%d ' % pr['kp'] if pr['kp'] > 2 else '') + ('STATE ' if pr['states'] else '') + ('EMPTY ' if pr['empty'] else ''))
                print('%-8s %-24s cards %2d svgs %3d h %5d %s' % (mode, rr, pr['cards'], pr['svgs'], pr['h'], flag), flush=True)
            ctx.close()
        br.close()
finally:
    srv.terminate()
    json.dump(RES, open(OUT / 'run.json', 'w'), indent=1)
