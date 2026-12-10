"""List the tables that are clipped (need horizontal scroll) at a given window width, and raw upper-case codes left in
table cells, chart keys and legends (for example ON_HOLD where the page should say "On hold").
usage: python -I p7_clip.py <hub.html> <dataset> <outdir> <strict|lenient> <width> <route;route;...>"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from p7_common import MOCKS, fonts, go, login, shot_name, start_mock, test_copy  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

hub, ds, outd, kind, width, routes = sys.argv[1:7]
OUT = pathlib.Path(outd); OUT.mkdir(parents=True, exist_ok=True)
URL = pathlib.Path(test_copy(hub, str(OUT / 'hub_test.html'))).resolve().as_uri()
srv = start_mock(MOCKS[kind], ds, str(OUT / ('mock_%s.log' % kind)))
JS = r'''() => {
  const main = document.querySelector('#main');
  const out = [];
  main.querySelectorAll('table').forEach(t => {
    let w = t.parentElement; while (w && w !== main && !(w.scrollWidth > w.clientWidth + 1 && getComputedStyle(w).overflowX !== 'visible')) w = w.parentElement;
    if (!w || w === main || w.clientWidth <= 1) return;   // skip table views kept for screen readers only
    const card = t.closest('.ui-card, section, article');
    const h = card ? (card.querySelector('h2, h3, .ui-card__title') || {}).textContent : '';
    out.push({ card: (h || '').trim().slice(0, 60), kind: t.className, over: w.scrollWidth - w.clientWidth, wrapW: w.clientWidth,
      cols: [...t.querySelectorAll('thead th')].map(th => th.textContent.trim() + ':' + Math.round(th.getBoundingClientRect().width)).join(' | ').slice(0, 400) });
  });
  const ACR = /^(VO|EOT|LD|NCR|RFI|LSTK|EPCI|EPC|FIDIC|IPC|PO|CA|WP|BCR|UB|MR|QRA|ACA|AFE|EAC|ETC|BAC|CPI|SPI|MH|USD|IDR|HSE|QA|QC|MC|NE|EC|EN|PMB|CAM|NOC|NOD|NOI|FDC|DAAB|DAB|TOC|DNP|RFSU|MCC|RFC|WTO|IFC|IFR|LOI|LOA|POB|NPT|CPM|VAR|EMV|TCPI|VAC|ALL|K[0-9]|P[0-9]|I[0-9])$/;
  const caps = new Set();
  main.querySelectorAll('td, th, .ch-key, .ch-legend span, li, dd, dt, text').forEach(el => {
    if (el.children.length && el.tagName !== 'text') return;
    const t = (el.textContent || '').trim(); if (!t || t.length > 60) return;
    t.split(/[\s·,/()]+/).forEach(w => { if (/^[A-Z][A-Z_]{2,}$/.test(w) && !ACR.test(w)) caps.add(w + ' <- ' + t.slice(0, 40)); });
  });
  return { rows: out, caps: [...caps].slice(0, 25) };
}'''
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        ctx = br.new_context(viewport={'width': int(width), 'height': 900}, device_scale_factor=1); page = ctx.new_page(); fonts(page); LOG = []
        page.on('console', lambda m: m.type == 'error' and LOG.append(m.text[:300]))
        page.on('pageerror', lambda e: LOG.append('pageerror ' + str(e)[:300]))
        login(page, URL)
        for r in routes.split(';'):
            n0 = len(LOG)
            t_out = go(page, r, 1200)
            if t_out:
                LOG.append('timeout ' + t_out)
            res = page.evaluate(JS)
            page.screenshot(path=str(OUT / ('w%s_%s.png' % (width, shot_name(r)))), full_page=True)
            print('##', r, 'errors:', LOG[n0:], flush=True)
            if res['caps']:
                print('   CAPS:', ' | '.join(res['caps']), flush=True)
            for x in res['rows']:
                print('   %-40s %-14s over %4d of %4d  %s' % (x['card'], x['kind'][:14], x['over'], x['wrapW'], x['cols']), flush=True)
        br.close()
finally:
    srv.terminate()
