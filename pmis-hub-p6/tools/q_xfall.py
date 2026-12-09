"""Fallback: if the styled writer throws, the kit writer still returns a workbook. usage: q_xfall.py <hub> <mock> <ds>"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from p6_common import *
from playwright.sync_api import sync_playwright
hub, mock, ds = sys.argv[1:4]
srv = start_mock(mock, ds, str(P6 / 'build' / 'mock.log'))
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch(); page = br.new_page(); fonts(page)
        page.goto(pathlib.Path(hub).resolve().as_uri()); page.wait_for_selector('#lgUser', state='visible')
        page.fill('#lgUser', 'ald-pcm'); page.fill('#lgPin', pins()['ald-pcm']); page.click('#lgBtn')
        page.wait_for_selector('#main[data-ready^="executive"]', timeout=120000)
        r = page.evaluate('''async () => {
          const sh = [{ name: 'T', cols: [{ label: 'A', type: 'text' }, { label: 'B', type: 'num' }], rows: [['a', 1.5]] }];
          const ok = ADH.xlsx.book(sh, {}), n0 = (HUB.errors || []).length, g = window.getComputedStyle;
          window.getComputedStyle = () => { throw new Error('forced'); };
          let fb; try { fb = ADH.xlsx.book(sh, {}); } finally { window.getComputedStyle = g; }
          const t = async b => new TextDecoder().decode(new Uint8Array(await b.arrayBuffer()));
          const a = await t(ok), b = await t(fb);
          return { styled: ok.size, fallback: fb.size, styledHasTitleBand: a.includes('ADH PMIS Hub'), fallbackIsKit: !b.includes('Print_Titles'), errorsLogged: (HUB.errors || []).length - n0, wrapped: !!ADH.xlsx._v2 };
        }''')
        print(json.dumps(r)); br.close()
finally:
    srv.terminate()
