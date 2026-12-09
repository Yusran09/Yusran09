"""ADH PMIS P6 design pass – shared test helpers (mock Web App + Playwright). DUMMY DATA – FOR DEMONSTRATION ONLY"""
import json, os, pathlib, re, subprocess, sys, time, urllib.request
P6 = pathlib.Path(__file__).resolve().parent.parent                # this folder: src/, tools/ (in/ and build/ stay out of git)
S = pathlib.Path(os.environ.get('P6_WORK') or P6.parent)           # work area: venv/, fixture/, nodetools/, work/ADH_PMIS_P4 (fonts)
FS = S / 'work' / 'ADH_PMIS_P4' / 'node_modules' / '@fontsource'
FONTS = [('Inter', 'inter', w) for w in (300, 400, 500, 600, 700)] + [('JetBrains Mono', 'jetbrains-mono', w) for w in (400, 500)]
FCSS = ''.join("@font-face{font-family:'%s';font-style:normal;font-weight:%d;font-display:block;src:url(https://fonts.gstatic.com/local/%s-latin-%d-normal.woff2) format('woff2');}" % (n, w, d, w) for n, d, w in FONTS)
PORT = 8787
PINS = str(P6 / '.p6_pins.json')          # test PINs – never shared
VPS = {'desktop': dict(viewport={'width': 1440, 'height': 900}, device_scale_factor=1),
       'mobile': dict(viewport={'width': 390, 'height': 844}, device_scale_factor=1, is_mobile=True, has_touch=True)}


def test_copy(src, dst):
    """Copy of the hub whose API_URL points at the local mock (the real URL never leaves the delivered file)."""
    t = pathlib.Path(src).read_text(encoding='utf-8')
    t2, n = re.subn(r'(?m)^API_URL\s*=.*$', 'API_URL = http://localhost:%d/exec' % PORT, t, count=1)
    assert n == 1, 'API_URL line not found'
    assert 'script.google.com' not in t2, 'real URL still present in test copy'
    pathlib.Path(dst).write_text(t2, encoding='utf-8')
    return dst


def start_mock(mock_py, ds, log):
    subprocess.run(['pkill', '-f', 'mockapi.py %d' % PORT], check=False); time.sleep(0.8)
    if os.path.exists(PINS): os.remove(PINS)
    p = subprocess.Popen([sys.executable, '-I', str(mock_py), str(PORT), PINS, str(ds)], stdout=open(log, 'w'), stderr=subprocess.STDOUT)
    for _ in range(240):
        try:
            r = json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:%d/exec' % PORT, data=b'{"action":"ping"}', headers={'Content-Type': 'text/plain'}), timeout=5).read())
            if r.get('ok') and os.path.exists(PINS): return p
        except Exception:
            pass
        time.sleep(0.5)
    raise SystemExit('mock server did not start – see ' + str(log))


def fonts(page):
    page.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=FCSS, headers={'Access-Control-Allow-Origin': '*'}))
    def g(r):
        fn = r.request.url.rsplit('/', 1)[-1]; d = 'inter' if fn.startswith('inter') else 'jetbrains-mono'
        r.fulfill(status=200, content_type='font/woff2', body=(FS / d / 'files' / fn).read_bytes(), headers={'Access-Control-Allow-Origin': '*'})
    page.route('https://fonts.gstatic.com/**', g)


def pins():
    return json.load(open(PINS))
