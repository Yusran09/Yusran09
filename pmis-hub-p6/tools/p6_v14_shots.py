"""Release 1.4 review material: screenshots (DSF 2), Excel exports before / after (rendered with LibreOffice) and a short
screen recording. usage: python -I p6_v14_shots.py <hub_test.html> <mockapi.py> <dataset> <out_dir> [quick|mcards]
quick = light theme only, no video; mcards = the phone shots only (Excel files and renders are kept as they are)"""
import base64, json, pathlib, shutil, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from p6_common import *
from playwright.sync_api import sync_playwright
hub, mock, ds, out = sys.argv[1:5]; mode = sys.argv[5] if len(sys.argv) > 5 else ''; quick, mcards = mode == 'quick', mode == 'mcards'
out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
XL = out / '_xlsx'
if not mcards:
    shutil.rmtree(XL, ignore_errors=True); XL.mkdir()
URL = pathlib.Path(hub).resolve().as_uri()
srv = start_mock(mock, ds, str(P6 / 'build' / 'mock.log'))
log = {'console': [], 'shots': [], 'xlsx': []}
CAP = """() => { if (window.__cap) return; window.__cap = []; const b = ADH.xlsx.book;
  ADH.xlsx.book = function (sheets, opts) { window.__cap.push(JSON.stringify([sheets, opts || {}])); return b.apply(this, arguments); }; }"""
KIT = """async (i) => { const a = JSON.parse(window.__cap[i]), blob = ADH.xlsx._kitBook(a[0], a[1]), u = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode.apply(null, u.subarray(k, k + 32768)); return btoa(s); }"""


def login(page):
    page.fill('#lgUser', 'ald-pcm'); page.fill('#lgPin', pins()['ald-pcm']); page.click('#lgBtn')
    page.wait_for_selector('#main[data-ready]', timeout=120000)


def go(page, r, wait=2000):
    # setting the hash the page already has fires no hashchange: re-dispatch it so the route renders again
    page.evaluate('r => { document.querySelector("#main").removeAttribute("data-ready"); const h = "#/" + r;'
                  ' if (location.hash === h) dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h }', r)
    page.wait_for_selector('#main[data-ready^="%s"]' % r.split('?')[0], timeout=120000); page.wait_for_timeout(wait); page.mouse.move(2, 2); page.wait_for_timeout(150)


def shot(page, name, **kw):
    page.screenshot(path=str(out / name), **kw); log['shots'].append(name)


# the phone's fixed top bar and tab bar would sit over a card taller than the screen: hide them for a card picture
HIDE = '''(on) => { if (!on) { document.querySelectorAll('[data-q14h]').forEach(e => { e.style.visibility = e.getAttribute('data-q14h'); e.removeAttribute('data-q14h'); }); return 0; }
  let n = 0; document.querySelectorAll('body *').forEach(e => { const p = getComputedStyle(e).position;
    if ((p === 'fixed' || p === 'sticky') && !e.closest('.ui-card') && !e.querySelector('.ui-card')) { e.setAttribute('data-q14h', e.style.visibility || ''); e.style.visibility = 'hidden'; n++; } });
  return n; }'''


def card_shot(page, sel, name):
    loc = page.locator(sel).first.locator('xpath=ancestor-or-self::section[contains(@class,"ui-card")]').first
    loc.scroll_into_view_if_needed(); page.wait_for_timeout(400)
    log.setdefault('hidden', []).append(page.evaluate(HIDE, True))
    try:
        loc.screenshot(path=str(out / name))
    finally:
        page.evaluate(HIDE, False)
    log['shots'].append(name)


def full(page, name):
    page.evaluate('() => window.scrollTo(0, 0)'); page.wait_for_timeout(200)
    shot(page, name, full_page=True)


BOTH = '''() => { const a = document.querySelector('#e-pc').closest('.ui-card').getBoundingClientRect(), b = document.querySelector('#e-pct').closest('.ui-card').getBoundingClientRect();
  return { x: Math.min(a.left, b.left) - 12, y: Math.min(a.top, b.top) + scrollY - 12, w: Math.max(a.right, b.right) - Math.min(a.left, b.left) + 24,
           h: Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top) + 24 } }'''


def both_shot(page, name, w):
    page.locator('#e-pct').locator('xpath=ancestor::section[contains(@class,"ui-card")]').first.scroll_into_view_if_needed(); page.wait_for_timeout(300)
    b = page.evaluate(BOTH)
    shot(page, name, full_page=True, clip={'x': max(0, b['x']), 'y': b['y'], 'width': min(b['w'], w), 'height': b['h']})
    return b


def export(page, name, sel, h=''):
    tag = '''([sel, h]) => { const b = [...document.querySelectorAll(sel)].find(x => x.offsetParent && (!h || (((x.closest('.ui-card') || document).querySelector('h2') || {}).textContent || '').includes(h)));
      document.querySelectorAll('[data-q14c]').forEach(x => x.removeAttribute('data-q14c')); if (b) b.setAttribute('data-q14c', '1'); return !!b }'''
    assert page.evaluate(tag, [sel, h]), name
    with page.expect_download(timeout=60000) as dl:
        page.click('[data-q14c]')
    dl.value.save_as(str(XL / (name + '_after.xlsx')))
    i = page.evaluate('() => window.__cap.length - 1')
    (XL / (name + '_before.xlsx')).write_bytes(base64.b64decode(page.evaluate(KIT, i)))
    log['xlsx'].append(name)


try:
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        combos = [('desktop', {'width': 1440, 'height': 900}, False), ('mobile', {'width': 390, 'height': 844}, True)][1 if mcards else 0:]
        for vp, size, mob in combos:
            for th in (('light',) if quick else ('light', 'dark')):
                ctx = br.new_context(viewport=size, device_scale_factor=2, color_scheme=th, is_mobile=mob, has_touch=mob)
                page = ctx.new_page(); fonts(page)
                page.on('pageerror', lambda e: log['console'].append(str(e)[:200])); page.on('console', lambda m: m.type == 'error' and log['console'].append(m.text[:200]))
                page.goto(URL); page.wait_for_selector('#lgUser', state='visible'); page.wait_for_timeout(2400); page.mouse.move(2, 2)
                shot(page, '01_landing_%s_%s.png' % (vp, th))
                login(page); page.wait_for_selector('.v2-vm__t', timeout=60000); page.wait_for_timeout(2600); page.mouse.move(2, 2); page.wait_for_timeout(300)
                full(page, '02_executive_%s_%s.png' % (vp, th))
                if vp == 'desktop':
                    both_shot(page, '03_exec_board_matrix_%s_%s.png' % (vp, th), size['width'])
                    if th == 'light':
                        page.locator('.v2-vm__c').nth(page.evaluate('() => document.querySelectorAll(".v2-vm__t thead th.v2-vm__w").length') - 2).hover(); page.wait_for_timeout(350)
                        b = page.evaluate(BOTH); sy = page.evaluate('scrollY')
                        shot(page, '03b_exec_matrix_tooltip_%s_%s.png' % (vp, th), clip={'x': max(0, b['x']), 'y': b['y'] - sy, 'width': min(b['w'], 1440), 'height': b['h']})
                        page.locator('.v2-cb__trk').nth(0).hover(); page.wait_for_timeout(350)
                        shot(page, '03c_exec_board_tooltip_%s_%s.png' % (vp, th), clip={'x': max(0, b['x']), 'y': b['y'] - sy, 'width': min(b['w'], 1440), 'height': b['h']})
                        page.mouse.move(2, 2)
                        hero = page.locator('.v2-hero').first; hero.scroll_into_view_if_needed(); page.wait_for_timeout(300)
                        hero.screenshot(path=str(out / '04_exec_hero_scene_desktop_light.png')); log['shots'].append('04_exec_hero_scene_desktop_light.png')
                        page.set_viewport_size({'width': 1024, 'height': 800}); go(page, 'executive', 2400)
                        both_shot(page, '03d_exec_board_matrix_1024_%s.png' % th, 1024)
                        page.set_viewport_size(size); go(page, 'executive', 2200)
                        # Excel exports: the styled writer (after) and the kit's plain writer on the same data (before)
                        page.evaluate(CAP)
                        export(page, 'a_kpis', '#exX')
                        export(page, 'b_variance_trend', '.v2-vm [data-v2x]')
                        export(page, 'c_traffic_light_facility', '#e-fac [data-x]')
                        go(page, 'schedule', 1200); export(page, 'd_critical_activities', '#main [data-x]', 'Critical')
                        export(page, 'e_milestones', '#main [data-x]', 'Milestone tracker')
                        go(page, 'reports', 900); export(page, 'f_report_manpower', '#main button[data-x]', 'Manpower')
                    for i, r in enumerate(('progress', 'schedule', 'procurement')):
                        go(page, r); full(page, '05%s_%s_%s_%s.png' % ('abc'[i], r, vp, th))
                else:
                    card_shot(page, '#e-pc', '03e_exec_board_%s_%s.png' % (vp, th))
                    card_shot(page, '#e-pct', '03f_exec_matrix_%s_%s.png' % (vp, th))
                ctx.close()
        if not quick and not mcards:
            vdir = out / '_video'; shutil.rmtree(vdir, ignore_errors=True)
            ctx = br.new_context(viewport={'width': 1440, 'height': 900}, record_video_dir=str(vdir), record_video_size={'width': 1440, 'height': 900})
            page = ctx.new_page(); fonts(page)
            page.goto(URL); page.wait_for_selector('#lgUser', state='visible'); page.wait_for_timeout(4200)
            page.click('#lgUser'); page.keyboard.type('ald-pcm', delay=55); page.click('#lgPin'); page.keyboard.type(pins()['ald-pcm'], delay=55)
            page.wait_for_timeout(300); page.click('#lgBtn'); page.wait_for_selector('#main[data-ready]', timeout=120000); page.mouse.move(2, 2)
            page.wait_for_selector('.v2-vm__t', timeout=60000); page.wait_for_timeout(2600)
            card = page.locator('#e-pc').locator('xpath=ancestor::section[contains(@class,"ui-card")]').first
            y = page.evaluate('(e) => e.getBoundingClientRect().top', card.element_handle())
            page.mouse.wheel(0, y - 90); page.wait_for_timeout(1600)
            nw = page.evaluate('() => document.querySelectorAll(".v2-vm__t thead th.v2-vm__w").length')
            for k in (0, nw + 1, 2 * nw + 2, 3 * nw - 2):
                c = page.locator('.v2-vm__c').nth(max(0, k)); bb = c.bounding_box()
                page.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, steps=12); page.wait_for_timeout(750)
            for k in (0, 2):
                t = page.locator('.v2-cb__trk').nth(k); bb = t.bounding_box()
                page.mouse.move(bb['x'] + bb['width'] * 0.3, bb['y'] + bb['height'] / 2, steps=14); page.wait_for_timeout(800)
            x = page.locator('.v2-vm [data-v2x]'); bb = x.bounding_box()
            page.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, steps=12); page.wait_for_timeout(250)
            with page.expect_download(timeout=60000):
                x.click()
            page.wait_for_timeout(1800)
            r0 = page.locator('.v2-cb__row').nth(0); bb = r0.bounding_box()
            page.mouse.move(bb['x'] + 80, bb['y'] + 20, steps=10); page.wait_for_timeout(300)
            r0.click(); page.wait_for_selector('#main[data-ready^="progress"]', timeout=120000); page.wait_for_timeout(2200)
            page.evaluate('() => window.HUB.setScope("ALL")'); page.wait_for_timeout(300)
            a = page.locator('.ui-nav__a[href="#/schedule"]'); a.click(); page.wait_for_selector('#main[data-ready^="schedule"]', timeout=120000); page.wait_for_timeout(2000)
            page.mouse.wheel(0, 900); page.wait_for_timeout(1500)
            a = page.locator('.ui-nav__a[href="#/procurement"]'); a.click(); page.wait_for_selector('#main[data-ready^="procurement"]', timeout=120000); page.wait_for_timeout(2600)
            ctx.close()
            vids = sorted(vdir.glob('*.webm')); log['video'] = str(vids[0]) if vids else None
        br.close()
finally:
    srv.terminate()
if mcards:
    print(json.dumps(log, indent=1)); sys.exit(0)

# render the Excel files (first page, print layout) and crop to the content
PD = XL / '_pdf'; PD.mkdir(exist_ok=True)
prof = (P6 / 'build' / 'lo_profile').resolve()
subprocess.run(['soffice', '-env:UserInstallation=file://%s' % prof, '--headless', '--convert-to', 'pdf', '--outdir', str(PD)] + sorted(str(p) for p in XL.glob('*.xlsx')),
               capture_output=True, timeout=600)
from PIL import Image, ImageChops
for pdf in sorted(PD.glob('*.pdf')):
    stem = pdf.stem
    subprocess.run(['pdftoppm', '-png', '-r', '144', '-f', '1', '-l', '1', '-singlefile', str(pdf), str(PD / stem)], check=True)
    im = Image.open(PD / (stem + '.png')).convert('RGB')
    bg = Image.new('RGB', im.size, (255, 255, 255)); box = ImageChops.difference(im, bg).getbbox()
    if box:
        h = im.height; box = (max(0, box[0] - 28), max(0, box[1] - 28), min(im.width, box[2] + 28), min(box[3] + 28, h - 70) if box[3] > h - 90 else min(h, box[3] + 28))
        im = im.crop(box)
        # the page footer sits at the bottom of the sheet: keep the table, not the empty page between them
        g = im.convert('L'); rows = [min(g.crop((0, y, g.width, y + 1)).getdata()) for y in range(g.height)]
        last = max((y for y, v in enumerate(rows) if v < 250), default=g.height - 1)
        im = im.crop((0, 0, im.width, min(im.height, last + 28)))
    im.save(out / ('08%s.png' % stem)); log['shots'].append('08%s.png' % stem)
print(json.dumps(log, indent=1))
