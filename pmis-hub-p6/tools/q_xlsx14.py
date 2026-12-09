"""Click every visible export button on a set of routes and save the files.
usage: q_xlsx14.py <hub_test.html> <mockapi.py> <dataset> <outdir> [route,route,...]"""
import json, os, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from p6_common import *
from playwright.sync_api import sync_playwright
hub, mock, ds, od = sys.argv[1:5]
routes = sys.argv[5].split(',') if len(sys.argv) > 5 else ['executive', 'progress', 'schedule', 'procurement', 'reports']
URL = pathlib.Path(hub).resolve().as_uri(); od = pathlib.Path(od); od.mkdir(parents=True, exist_ok=True)
srv = start_mock(mock, ds, str(P6 / 'build' / 'mock.log'))
got, errs = [], []
LIST = '''() => [...document.querySelectorAll('#main [data-x], #main #exX, #main [data-v2x]')].filter(b => b.offsetParent && !b.disabled).map((b, i) => {
  b.setAttribute('data-q14', i); const c = b.closest('.ui-card, section');
  return { i, t: ((c && c.querySelector('h2')) || {}).textContent || b.textContent.trim(), tbl: !!(b.closest('.ui-tbl') && b.closest('.ui-tbl').__v2tbl), info: ((b.closest('.ui-tbl') || document).querySelector('.ui-tbl__info') || {}).textContent || '' } })'''
WRAP = """() => { if (window.__q14) return; window.__q14 = 1; const b = ADH.xlsx.book;
  ADH.xlsx.book = function (sheets, opts) { window.__lastBook = JSON.stringify(sheets.map(s => ({ name: s.name, cols: (s.cols || []).map(c => c.label), rows: s.rows || [] }))); return b.apply(this, arguments); }; }"""
def go(page, route):
    page.evaluate('r => { document.querySelector("#main").removeAttribute("data-ready"); location.hash = "#/" + r }', route)
    page.wait_for_selector('#main[data-ready^="%s"]' % route, timeout=120000); page.wait_for_timeout(900)
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = br.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True, reduced_motion='reduce', color_scheme=os.environ.get('Q14_SCHEME', 'light'))
        page = ctx.new_page(); fonts(page)
        page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(URL); page.wait_for_selector('#lgUser', state='visible')
        page.fill('#lgUser', 'ald-pcm'); page.fill('#lgPin', pins()['ald-pcm']); page.click('#lgBtn')
        page.wait_for_selector('#main[data-ready^="executive"]', timeout=120000); page.wait_for_selector('.v2-vm [data-v2x]', timeout=20000)
        page.evaluate(WRAP)
        for r in routes:
            if r != 'executive': go(page, r)
            else: page.wait_for_timeout(900)
            for b in page.evaluate(LIST):
                nm = '%s_%02d_%s' % (r, b['i'], re.sub(r'\W+', '_', b['t']).strip('_')[:40])
                try:
                    with page.expect_download(timeout=30000) as dl:
                        page.click('[data-q14="%d"]' % b['i'])
                    d = dl.value; p = od / (nm + '.xlsx'); d.save_as(str(p)); (od / (nm + '.json')).write_text(page.evaluate('() => window.__lastBook || "null"'))
                    got.append({'file': p.name, 'suggested': d.suggested_filename, 'title': b['t'], 'kitTable': b['tbl'], 'screen': b['info']})
                except Exception as e:
                    got.append({'file': None, 'title': b['t'], 'err': str(e)[:160]})
                page.wait_for_timeout(250)
        hub_errs = page.evaluate('() => (window.HUB.errors || []).map(e => String(e && (e.stack || e.message) || e)).slice(0, 6)')
        br.close()
finally:
    srv.terminate()
print(json.dumps({'files': got, 'console': errs[:6], 'hubErrors': hub_errs}, indent=1))
