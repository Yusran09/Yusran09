"""Shared helpers of the browser tests: one mock Web App per port that stays up between runs, a test copy of the hub that points at localhost, sign-in, navigation.
Work area: $P6_WORK (fonts, see ../pmis-hub-p6/README.md). Everything the tests write goes to build/test, which stays out of git.
Common settings of the tools (environment): D3_DS = data set folder, D3_PORT (default 8788), D3_SCOPE = ALL or a contract, D3_USER, D3_SIZE = 1536x730."""
import fcntl, json, os, pathlib, re, subprocess, sys, time, urllib.request

P = pathlib.Path(__file__).resolve().parent.parent; R = P.parent
sys.path.insert(0, str(R / 'pmis-hub-p7' / 'tools'))
from p7_common import VPS, fonts  # noqa: E402,F401

RUN = P / 'build' / 'test'; RUN.mkdir(parents=True, exist_ok=True)
MOCK = str(R / 'pmis-hub-p8' / 'tools' / 'p8_mockapi.py'); PLUG = str(P / 'tools' / 'd3_mock_hub.py')
BARE = ['--disable-gpu', '--disable-3d-apis']                                                   # no graphics card and no WebGL: every page has to work like this
DS = os.environ.get('D3_DS') or sys.exit('set D3_DS to the test data set (see README.md)')
PORT = int(os.environ.get('D3_PORT', 8788)); SCOPE = os.environ.get('D3_SCOPE', 'ALL'); USER = os.environ.get('D3_USER', 'ald-pcm')


def ping(port):
    try:
        r = json.loads(urllib.request.urlopen(urllib.request.Request('http://localhost:%d/exec' % port, data=b'{"action":"ping"}', headers={'Content-Type': 'text/plain'}), timeout=4).read())
        return bool(r.get('ok'))
    except Exception:
        return False


def mock(ds=DS, port=PORT, fresh=False):
    """start the mock for a data set once and keep it running (state file per port); restarted when the data set or the mock changes. Tests that start together wait for the first one"""
    with open(RUN / ('mock_%d.lock' % port), 'w') as lock: fcntl.flock(lock, fcntl.LOCK_EX); return serve(ds, port, fresh)


def serve(ds, port, fresh):
    st = RUN / ('mock_%d.json' % port); pins = RUN / ('.pins_%d.json' % port)
    key = '%s|%s|%s|%s' % (ds, MOCK, os.path.getmtime(MOCK), os.path.getmtime(PLUG))
    if st.exists() and not fresh:
        o = json.loads(st.read_text())
        if o.get('key') == key and ping(port): return json.loads(pins.read_text())
        try:
            if b'mockapi' in pathlib.Path('/proc/%d/cmdline' % o['pid']).read_bytes(): os.kill(o['pid'], 15); time.sleep(.6)
        except Exception: pass
    if pins.exists(): pins.unlink()
    p = subprocess.Popen([sys.executable, '-I', MOCK, str(port), str(pins), str(ds)], stdout=open(RUN / ('mock_%d.log' % port), 'w'), stderr=subprocess.STDOUT, start_new_session=True, env=dict(os.environ, MOCK_PLUG=PLUG))
    st.write_text(json.dumps({'pid': p.pid, 'key': key}))
    for _ in range(200):
        if ping(port) and pins.exists(): return json.loads(pins.read_text())
        time.sleep(.3)
    raise SystemExit('mock did not start')


def test_copy(src, dst, port=PORT):
    t = pathlib.Path(src).read_text(encoding='utf-8')
    t2, n = re.subn(r'(?m)^API_URL\s*=.*$', 'API_URL = http://localhost:%d/exec' % port, t, count=1)
    assert n == 1 and 'script.google.com' not in t2
    pathlib.Path(dst).parent.mkdir(parents=True, exist_ok=True); pathlib.Path(dst).write_text(t2, encoding='utf-8'); return pathlib.Path(dst).resolve().as_uri()


def login(page, url, pins, user=USER, route=''):
    page.goto(url + ('#/' + route if route else ''))
    page.wait_for_selector('#lgUser', state='visible'); page.fill('#lgUser', user); page.fill('#lgPin', pins[user]); page.click('#lgBtn')
    page.wait_for_selector('#main[data-ready]', timeout=90000)


def go(page, route, wait=900):
    page.evaluate('(r) => { document.querySelector("#main").removeAttribute("data-ready"); location.hash = "#/" + r }', route)
    try: page.wait_for_selector('#main[data-ready]', timeout=90000)
    except Exception as e: return str(e)[:160]
    page.wait_for_timeout(wait)


def scope(page, sc=None):
    if page.evaluate('HUB.scope') != (sc or SCOPE): page.evaluate('(s) => HUB.setScope(s)', sc or SCOPE); page.wait_for_timeout(400)


def quiet(msgs):
    """console messages without the notes of the browser about its own graphics process"""
    return [m for m in msgs if 'GL Driver Message' not in m and 'GPU process' not in m]


def stop(port=PORT):
    """end the mock Web App of a port, if it is ours"""
    st = RUN / ('mock_%d.json' % port); o = json.loads(st.read_text()) if st.exists() else {}
    try:
        if b'mockapi' in pathlib.Path('/proc/%d/cmdline' % o['pid']).read_bytes(): os.kill(o['pid'], 15); print('stopped the mock on port', port)
    except (KeyError, OSError): print('no mock on port', port)


if __name__ == '__main__': stop()
