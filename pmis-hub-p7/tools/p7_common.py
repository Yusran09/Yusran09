"""Shared helpers for the P7 browser tools: the P6 test helpers, the two mock Web Apps and the sign-in step.
The P6 helpers live in ../pmis-hub-p6/tools (fonts, test copy with a localhost API_URL, mock start, test PINs)."""
import pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
P6T = HERE.parent.parent / 'pmis-hub-p6' / 'tools'
sys.path.insert(0, str(P6T))
from p6_common import PORT, VPS, fonts, pins, start_mock, test_copy  # noqa: E402,F401

MOCKS = {
    'lenient': P6T / 'p6_lenient_mockapi.py',   # P5 mock + lenient reads: unknown table -> 0 rows (needs P6_WORK, see README)
    'strict': HERE / 'p5_mockapi.py',           # same validation as the Web App: an unknown table or column is an error
}


def login(page, url, user='ald-pcm'):
    page.goto(url)
    page.wait_for_selector('#lgUser', state='visible')
    page.fill('#lgUser', user)
    page.fill('#lgPin', pins()[user])
    page.click('#lgBtn')
    page.wait_for_selector('#main[data-ready]', timeout=120000)
    page.wait_for_timeout(600)


def go(page, route, wait=1500):
    """Open a hash route and wait until the page reports ready. Returns None, or the timeout message."""
    page.evaluate('(r) => { document.querySelector("#main").removeAttribute("data-ready"); location.hash = "#/" + r }', route)
    err = None
    try:
        page.wait_for_selector('#main[data-ready]', timeout=120000)
    except Exception as e:  # keep going: the caller records the timeout with the route
        err = str(e)[:200]
    page.wait_for_timeout(wait)
    return err


def shot_name(route):
    return route.replace('/', '_').replace('?', '_').replace('=', '_')
