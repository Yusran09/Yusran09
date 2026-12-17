"""P8 route run: render the Recovery plan routes (and any other routes) on the P8 test double and collect console errors,
overflow, stray text (undefined / NaN / development wording / phase and rule IDs / raw codes), state panels and full-page screenshots.
usage: python -I p8_run.py <hub.html> <dataset> <outdir> [modes]        modes: comma list of d-light,d-dark,m-light,m-dark
env:   P8_ROUTES  routes separated by ';'   P8_USER  user to sign in as (default vmc-eng)   P8_MOCK  test double (default p8_mockapi.py)
The hub test copy points at localhost only."""
import json, os, pathlib, re, sys
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, os.environ.get('P7_TOOLS') or str(HERE.parent.parent / 'pmis-hub-p7' / 'tools'))
from p7_common import VPS, fonts, go, login, start_mock, test_copy  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

hub, ds, outd = sys.argv[1:4]
modes = (sys.argv[4] if len(sys.argv) > 4 else 'd-light,d-dark,m-light').split(',')
OUT = pathlib.Path(outd); OUT.mkdir(parents=True, exist_ok=True)
URL = pathlib.Path(test_copy(hub, str(OUT / 'hub_test.html'))).resolve().as_uri()
srv = start_mock(os.environ.get('P8_MOCK') or HERE / 'p8_mockapi.py', ds, str(OUT / 'mock.log'))
P8R = ['recovery', 'recovery/E03E06', 'recovery/E05/WP-C-F20-PIP-03', 'recovery/report/ALL', 'reports?r=p8-recovery']
ROUTES = os.environ['P8_ROUTES'].split(';') if os.environ.get('P8_ROUTES') else P8R
USER = os.environ.get('P8_USER', 'vmc-eng')
BAD = (r'\bundefined\b|\bNaN\b|\bnull\b|\[object|Infinity|DUMMY|DEMONSTRATION|\bP\d{1,2}\b|\bSoon\b|coming soon|prototype|mock-?up|synthetic'
       r'|\b[DSRX]-\d\d\b|TODO|fixture|\bCR-\d\d\b|\bA-RCV-\d\d\b|\bA-P8-\d\d\b|\bMOD-\d\d\b'
       r'|\b(?:CARRY_OVER_OFFSHORE|EXPEDITE_SUPPLY|ADD_CREWS|RESEQUENCE|VESSEL_SPREAD|PARALLEL_WORK|EXTEND_SHIFT|INDICATIVE|SUBMITTED|EDITED|CONTRACTOR|EMPLOYER|RECOVERY_[A-Z]+|[A-Z]+_[A-Z_]+)\b')
PROBE = r'''(bad) => {
  const main = document.querySelector('#main'), t = main.innerText;
  const hits = []; const re = new RegExp(bad, 'g'); let m; while ((m = re.exec(t)) && hits.length < 16) hits.push(t.slice(Math.max(0, m.index - 50), m.index + 40).replace(/\n/g, ' ⏎ '));
  const vis = el => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().width > 0 };
  const over = [...main.querySelectorAll('.ui-card, .ui-kpi, [class*="p8-"]')].filter(vis).filter(e => e.scrollWidth - e.clientWidth > 2 && !e.closest('.ui-tbl__wrap') && getComputedStyle(e).overflowX !== 'auto')
    .slice(0, 8).map(e => (e.className + '').slice(0, 40) + ' ' + ((e.querySelector('h2,h3,h4') || {}).textContent || '').slice(0, 40) + ' +' + (e.scrollWidth - e.clientWidth));
  const kp = [...main.querySelectorAll('.ui-kpis')].filter(vis).length;
  const states = [...main.querySelectorAll('.ui-state')].filter(vis).map(s => s.innerText.replace(/\n/g, ' | ').slice(0, 160));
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
            login(page, URL, USER)
            page.evaluate('(t) => { if (window.ADH && ADH.theme && ADH.theme.set) ADH.theme.set(t); else document.documentElement.setAttribute("data-theme", t) }', theme)
            for rr in ROUTES:
                n0 = len(LOG)
                t_out = go(page, rr, 2200)
                if t_out:
                    LOG.append(['timeout', rr + ' ' + t_out])
                pr = page.evaluate(PROBE, BAD)
                pr['console'] = LOG[n0:]
                RES['%s %s' % (mode, rr)] = pr
                page.screenshot(path=str(OUT / ('%s_%s.png' % (mode, re.sub(r'[^a-z0-9]+', '_', rr.lower())))), full_page=True)
                flag = (('ERR ' if pr['console'] or pr['err'] else '') + ('OVER ' if pr['pageOver'] > 0 or pr['over'] else '') + ('TXT ' if pr['hits'] else '')
                        + ('KP%d ' % pr['kp'] if pr['kp'] > 2 else '') + ('STATE ' if pr['states'] else '') + ('EMPTY ' if pr['empty'] else ''))
                print('%-8s %-34s cards %2d svgs %3d h %5d %s' % (mode, rr, pr['cards'], pr['svgs'], pr['h'], flag), flush=True)
            ctx.close()
        br.close()
finally:
    srv.terminate()
    json.dump(RES, open(OUT / 'run.json', 'w'), indent=1)
