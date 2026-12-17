"""Small probe on the P8 test double: run a JS expression on a route after sign-in and print the result (JSON).
usage: python -I p8_probe.py <hub.html> <dataset> <outdir> <route> <js-file> [desktop|mobile] [user]"""
import json, os, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, os.environ.get('P7_TOOLS') or str(HERE.parent.parent / 'pmis-hub-p7' / 'tools'))
from p7_common import VPS, fonts, go, login, start_mock, test_copy  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402
hub, ds, outd, route, jsf = sys.argv[1:6]
dev = sys.argv[6] if len(sys.argv) > 6 else 'desktop'; user = sys.argv[7] if len(sys.argv) > 7 else 'vmc-eng'
OUT = pathlib.Path(outd); OUT.mkdir(parents=True, exist_ok=True)
URL = pathlib.Path(test_copy(hub, str(OUT / 'hub_test.html'))).resolve().as_uri()
srv = start_mock(os.environ.get('P8_MOCK') or HERE / 'p8_mockapi.py', ds, str(OUT / 'mock.log'))
try:
    with sync_playwright() as pw:
        br = pw.chromium.launch(); ctx = br.new_context(**VPS[dev]); page = ctx.new_page(); fonts(page); LOG = []
        page.on('console', lambda m: m.type in ('error', 'warning') and LOG.append(m.text[:300]))
        page.on('pageerror', lambda e: LOG.append('pageerror ' + str(e)[:300]))
        login(page, URL, user); go(page, route, 2000)
        res = page.evaluate(open(jsf, encoding='utf-8').read())
        if isinstance(res, dict) and res.get('shot'): page.screenshot(path=str(OUT / res['shot']), full_page=False)
        print(json.dumps(res, indent=1, ensure_ascii=False)[:6000]); print('console:', LOG[:6])
        br.close()
finally:
    srv.terminate()
