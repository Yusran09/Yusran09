"""Small probe: open routes on the local mock Web App and print overflowing KPI tiles, state panels and console errors.
usage: python -I p7_probe.py <hub.html> <dataset> <outdir> <strict|lenient> <route;route;...> [desktop|mobile]
The strict mock with a data set that lacks the P7 tables shows how the pages behave on a Web App without them."""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from p7_common import MOCKS, VPS, fonts, go, login, shot_name, start_mock, test_copy  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

hub, ds, outd, kind, routes = sys.argv[1:6]
dev = sys.argv[6] if len(sys.argv) > 6 else 'desktop'
OUT = pathlib.Path(outd); OUT.mkdir(parents=True, exist_ok=True)
URL = pathlib.Path(test_copy(hub, str(OUT / 'hub_test.html'))).resolve().as_uri()
srv = start_mock(MOCKS[kind], ds, str(OUT / ('mock_%s.log' % kind)))
JS = r'''() => {
  const main = document.querySelector('#main');
  const vis = el => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().width > 0 };
  const kpi = [...main.querySelectorAll('.ui-kpi')].filter(vis).filter(e => e.scrollWidth - e.clientWidth > 2).map(e => ({ text: e.innerText.replace(/\n/g, ' | ').slice(0, 160), over: e.scrollWidth - e.clientWidth, w: e.clientWidth,
      kids: [...e.querySelectorAll('*')].filter(c => c.scrollWidth - c.clientWidth > 2).slice(0, 4).map(c => c.className + ' :: ' + c.innerText.slice(0, 60) + ' +' + (c.scrollWidth - c.clientWidth)) }));
  const states = [...main.querySelectorAll('.ui-state')].filter(vis).map(s => s.innerText.replace(/\n/g, ' | ').slice(0, 160));
  return { title: (main.querySelector('.ui-page-hd h2, .ui-page-hd h1') || {}).textContent, kpi, states, cards: main.querySelectorAll('.ui-card').length };
}'''
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = br.new_context(**VPS[dev]); page = ctx.new_page(); fonts(page); LOG = []
        page.on('console', lambda m: m.type in ('error', 'warning') and LOG.append([m.type, m.text[:300]]))
        page.on('pageerror', lambda e: LOG.append(['pageerror', str(e)[:400]]))
        login(page, URL)
        for r in routes.split(';'):
            n0 = len(LOG)
            t_out = go(page, r)
            if t_out:
                LOG.append(['timeout', t_out])
            res = page.evaluate(JS); res['console'] = LOG[n0:]
            print(r, json.dumps(res, ensure_ascii=False)[:2500], flush=True)
            page.screenshot(path=str(OUT / ('%s_%s.png' % (kind, shot_name(r)))), full_page=True)
        br.close()
finally:
    srv.terminate()
