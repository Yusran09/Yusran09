"""Every section of every page: does it fit the window? One line per page, ▲ marks a section taller than the window, console messages at the end.
usage: python3 -I d3_sections.py <hub> <picture folder> <d|m>-<light|dark> "route;route…"          (D3_SIZE=1536x730, D3_NOPIC=1 for no pictures; at most 8 pages per call)"""
import sys, pathlib, re, os
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from d3_common import *
from concurrent.futures import ProcessPoolExecutor
hub, outd, mode, routes = sys.argv[1:5]; PIC = not os.environ.get('D3_NOPIC')
def job(a):
    rs, url, pins = a
    from playwright.sync_api import sync_playwright
    out = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(args=BARE); dev, theme = mode.split('-'); vp = dict(VPS['desktop' if dev == 'd' else 'mobile'])
        if os.environ.get('D3_SIZE'): w, h = map(int, os.environ['D3_SIZE'].split('x')); vp['viewport'] = {'width': w, 'height': h}
        ctx = br.new_context(**vp, color_scheme='dark' if theme == 'dark' else 'light', **({} if os.environ.get('D3_MOVE') else {'reduced_motion': 'reduce'}))
        page = ctx.new_page(); fonts(page); LOG = []
        page.on('console', lambda m: m.type in ('error', 'warning') and LOG.append(m.text[:240])); page.on('pageerror', lambda e: LOG.append('pageerror ' + str(e)[:300]))
        login(page, url, pins, USER); page.evaluate('(t) => ADH.theme.set(t)', theme)
        scope(page)
        vh = page.evaluate('innerHeight')
        for r in rs:
            n = len(LOG); t = go(page, r, 500); ls = page.evaluate('HUB.sections.list'); keys = [x['key'] for x in ls] or [None]; o = []
            for i, k in enumerate(keys):
                if k: page.evaluate('(k) => HUB.sections.show(k)', k); page.wait_for_timeout(360)
                h = page.evaluate('document.scrollingElement.scrollHeight'); over = page.evaluate('document.scrollingElement.scrollWidth - innerWidth')
                if PIC: page.screenshot(path=str(pathlib.Path(outd) / ('%s_%s_%d.png' % (mode, re.sub(r'[^a-zA-Z0-9]+', '_', r), i))))
                o.append('%s %d%s%s' % (k or '(no sections)', h, ' ▲%d' % (h - vh) if h > vh + 1 else '', ' WIDE%d' % over if over > 1 else ''))
            err = page.evaluate('(HUB.errors || []).splice(0).map(e => String(e && (e.stack || e.message) || e).slice(0, 300))')
            out.append('%-22s %s %s %s' % (r, ' · '.join(o), t or '', (quiet(LOG[n:])[:4] + err) or ''))
        br.close()
    return out
if __name__ == '__main__':
    pathlib.Path(outd).mkdir(parents=True, exist_ok=True); pins = mock(DS, PORT); url = test_copy(hub, str(RUN / ('sec_%d.html' % os.getpid())), PORT)
    rs = [r for r in routes.split(';') if r]; n = min(4, len(rs))
    with ProcessPoolExecutor(n) as ex:
        for o in ex.map(job, [(rs[i::n], url, pins) for i in range(n)]): print('\n'.join(o))
