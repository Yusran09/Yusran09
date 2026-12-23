"""Is the content of every page still the same as in the hub before? Counts the words outside the drawings and the section bar after every section was opened.
usage: python3 -I d3_compare.py <old hub> <new hub> "route;route…"          (D3_DEV=mobile for the phone; at most 6 pages per call)"""
import sys, pathlib, os, collections; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from d3_common import *
from playwright.sync_api import sync_playwright
A, B, routes = sys.argv[1:4]; pins = mock(); tag = str(os.getpid()); dev = os.environ.get('D3_DEV', 'desktop')
JS = """() => { const o = [], w = document.createTreeWalker(document.querySelector('#main'), NodeFilter.SHOW_TEXT); while (w.nextNode()) { const e = w.currentNode.parentElement; if (e.closest('svg,.sx-bar,.v2-fill,.m3-go,.m3-view,.v2-scene,script,style')) continue; const t = w.currentNode.nodeValue.trim(); if (t) o.push(...t.split(/\\s+/)); } return o; }"""
bad = 0; tot = 0
with sync_playwright() as pw:
    br = pw.chromium.launch(args=BARE); PG = []
    for i, h in enumerate((A, B)):
        ctx = br.new_context(**VPS[dev], reduced_motion='reduce'); page = ctx.new_page(); fonts(page); login(page, test_copy(h, str(RUN / ('tc_%s_%d.html' % (tag, i)))), pins); scope(page); PG.append(page)
    for r in routes.split(';'):
        c = []
        for page in PG:
            go(page, r, 900)
            for k in page.evaluate("window.HUB.sections ? HUB.sections.list.map(s => s.key) : []"): page.evaluate('(k) => HUB.sections.show(k)', k); page.wait_for_timeout(300)      # what is drawn when a section opens
            c.append(collections.Counter(page.evaluate(JS)))
        lost, more = c[0] - c[1], c[1] - c[0]; tot += sum(c[0].values()); bad += bool(lost or more)
        print('%-22s %6d words %s' % (r, sum(c[0].values()), 'same' if not (lost or more) else 'LOST %s · MORE %s' % (dict(lost.most_common(14)), dict(more.most_common(14)))))
    br.close()
for i in (0, 1): (RUN / ('tc_%s_%d.html' % (tag, i))).unlink()
print('%d words compared, %d route(s) differ' % (tot, bad))
