"""The 3D model with a graphics card (the software card of Chromium stands in for one): it takes over with the right picture, draws at full size while the model turns,
and whatever happens to it, the processor goes on and the scene is never empty. args: page"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import d3_common as C
from playwright.sync_api import sync_playwright
pins = C.mock(); url = C.test_copy(sys.argv[1], C.RUN / 't_card.html'); bad = 0
WIDE = "Object.assign(HUB.out.model.E.limit, { all: 1e9, one: 1e9, tier: [1e9, 1e9, 1e9, 1e9], step: 1e9, stop: 1e9, series: 3 })"
PIC = """() => { const s = HUB.out.model.E.sheet(), k = document.createElement('canvas'); k.width = 80; k.height = 45; const g = k.getContext('2d'); g.drawImage(s, 0, 0, 80, 45); const d = g.getImageData(0, 0, 80, 45).data; let a = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; a += v; b += v * v; n++; } return Math.round(Math.sqrt(b / n - (a / n) ** 2)); }"""
def say(ok, t):
    global bad; bad += not ok; print(('PASS ' if ok else 'FAIL ') + t)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); x = b.new_context(viewport={'width': 900, 'height': 560}); x.add_init_script(path=str(pathlib.Path(__file__).resolve().parent / 'd3_card_init.js')); x.add_init_script('setInterval(() => { try { const E = HUB.out.model.E; if (E && !E.wide) { E.wide = 1; ' + WIDE + '; } } catch (_) { } }, 1)'); g = x.new_page(); err = []; g.on('pageerror', lambda e: err.append(str(e)[:200]))
    C.login(g, url, pins, route='executive'); C.scope(g); g.evaluate("location.hash = '#/model'"); E = 'HUB.out.model.E'; until = lambda f, ms=60000: g.wait_for_function(f, timeout=ms)
    until('HUB.out.model && HUB.out.model.E'); until('!!' + E + '.card', 100000); i = g.evaluate(E + '.info()'); say(g.evaluate(E + '.card') == 'on' and i['trial'] and i['trial'][1] < 20, 'the card takes over, difference to the processor %s of 255' % (i['trial'] and i['trial'][1])); say(g.evaluate(PIC) > 8, 'its picture shows the model')
    q = g.evaluate("async () => { const E = HUB.out.model.E, w = E.info().size[0]; const c = Object.assign({}, E.cam, { yaw: E.cam.yaw + 0.5 }); E.go(c, 1500); await new Promise((f) => setTimeout(f, 700)); return [w, E.info().size[0], E.busy()]; }"); say(q[0] == q[1] and q[0] >= 500, 'same size while it turns: %s' % q)
    c = g.evaluate("[document.querySelector('.m3 [data-x=card]').checked, document.querySelector('.m3 [data-x=card]').disabled]"); say(c == [True, False], 'the switch in the menu shows it')
    g.evaluate("(() => { const c = document.querySelector('.m3-gl'), l = c.getContext('webgl2').getExtension('WEBGL_lose_context'); l.loseContext(); " + E + ".draw(); })()"); until(E + ".card === 'lost'", 20000); g.wait_for_timeout(1200)
    say(g.evaluate(PIC) > 8 and g.evaluate("!document.querySelector('.m3-gl')"), 'the card is lost: the processor goes on with the model on the screen'); say(g.evaluate("!document.querySelector('.m3 [data-x=card]').checked"), 'the switch shows that too')
    g.evaluate("document.querySelector('.m3 [data-x=card]').checked = true; document.querySelector('.m3 [data-x=card]').onchange()"); until(E + ".card === 'on'"); say(g.evaluate(PIC) > 8, 'switched on again, the card draws')
    g.evaluate("document.querySelector('.m3 [data-x=card]').checked = false; document.querySelector('.m3 [data-x=card]').onchange()"); g.wait_for_timeout(1200); say(g.evaluate(E + '.card') == 'off' and g.evaluate(PIC) > 8, 'switched off, the processor draws')
    g.evaluate(E + ".limit.one = 0.01"); g.evaluate(E + '.useCard(true)'); until('!!' + E + '.card'); say(g.evaluate(E + '.card') == 'slow' and g.evaluate(PIC) > 8, 'a card that is too slow is not used: ' + g.evaluate(E + '.card')); say(not err, 'no errors on the page %s' % err[:2]); b.close()
print('failed: %d' % bad); sys.exit(1 if bad else 0)
