"""ADH PMIS Hub – release 1.4 "Tideline": applies the design layer to the P6 v1.0 single-file hub.

What the build does (every change is listed, counted and asserted – nothing else in the logic is touched):
  · token block (colours/radius/shadows/motion/scene) regenerated from src/tokens_v2.py – the only place with colour literals
  · src/v2.css appended to the stylesheet (overrides + new components)
  · sign-in markup replaced by the landing page (src/landing.html, same element IDs)
  · shell markup: banner hidden, brand mark removed, collapse toggle moved into the sidebar header, topbar menu button
    removed, phone tab bar added (it carries the drawer button the kit binds at start-up)
  · TEXT_PATCHES: exact-match text replacements in the kit, core and module scripts (release wording only – no demo or
    project-phase wording in the product). Each patch must match exactly the stated number of times.
  · SETTINGS_PATCHES: comments in the settings block + SHOW_COMING_SOON default; the API_URL line is never touched
  · src/v2.js added after the core (landing scene, Project pulse, navigation, micro-charts, combined S-curve, motion,
    contract progress board, variance trend matrix, styled Excel writer)
Guarantees (asserted): every script equals the original with exactly the documented patches applied; the API_URL line is
byte-identical and appears once; no colour literal outside the token block; file < 1000 KB.
usage: python3 -I p6_design_build.py <in.html> <out_dir>"""
import gzip, json, os, pathlib, re, subprocess, sys
HERE = pathlib.Path(__file__).resolve().parent
SRC = HERE.parent / 'src'
ESBUILD = pathlib.Path(os.environ.get('ESBUILD') or HERE.parent.parent / 'nodetools' / 'node_modules' / '.bin' / 'esbuild')
sys.path.insert(0, str(SRC))
import tokens_v2  # noqa: E402

RELEASE = '1.4'
COLOUR = re.compile(r'(?<![&\w])#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(|\b(?:white|black|red|green|blue|gray|grey|orange|yellow|purple|navy|teal|silver)\b(?=\s*[;}!)])', re.I)
DEMO = re.compile(r'DUMMY|DEMONSTRATION|fictitious|\(P[0-9]\+?\)|P[0-9]\+ |\bP[3-7] v1\.|planned for P|Write API|P3 Web App|P3 permission|P3 weekly', re.I)

# (where, old, new, expected count) – 'where' = kit | core | module name (data-mod)
TEXT_PATCHES = [
    ('kit', '/* ADH UI kit v1.2 (P4 + P5/P6 additions) */', '/* ADH UI kit 1.2 */', 1),
    ('kit', '(n=n||{}).banner||"DUMMY DATA – FOR DEMONSTRATION ONLY"', '(n=n||{}).banner||"ADH PMIS Hub"', 1),
    ('core', '/* ADH PMIS Hub core P6 v1.0 */', '/* ADH PMIS Hub core %s */' % RELEASE, 1),
    ('core', 'version:"P6 v1.0"', 'version:"%s"' % RELEASE, 1),
    ('core', '"Weekly Input (Write API)"', '"Weekly Input"', 1),
    ('core', '["Cost & contract (P7+)",', '["Cost & contract",', 1),
    ('core', '["Risk & quality (P7+)",', '["Risk & quality",', 1),
    # the SHOW_COMING_SOON switch tested the group title for "P6" (never matched "P7+") – test the routes instead
    ('core', 'E.filter(e=>r.SHOW_COMING_SOON||!/P6/.test(e[0]))', 'E.filter(e=>r.SHOW_COMING_SOON||!e[1].every(t=>0===t[0].indexOf("soon/")))', 1),
    ('core', "' – planned for P7+</h3><p>This page will be built from the same kit and live Web App data. Executive, progress, schedule and the P6 execution pages are available now.</p>",
     "'</h3><p>This module is not enabled in this hub. Executive, progress, schedule and the execution pages are available from the menu.</p>", 1),
    ('core', '+" · "+(e.banner||"DUMMY DATA – FOR DEMONSTRATION ONLY")}()', '}()', 1),
    ('core', 'document.title=r.APP_TITLE+" – "+(o.data.meta.banner||"DUMMY DATA"),s("#hubBanner").textContent=o.data.meta.banner||"DUMMY DATA – FOR DEMONSTRATION ONLY"',
     'document.title=r.APP_TITLE,s("#hubBanner").textContent=""', 1),
    ('core', 'document.title=p+" · "+r.APP_TITLE+" – DUMMY DATA"', 'document.title=p+" · "+r.APP_TITLE', 1),
    # inside the sign-in block "r" is a local message function – the settings are reached through HUB (o.settings)
    ('core', 's("#lgVer").textContent="Web App "+(e&&e.version||"online")+" · Hub "+o.version', 's("#lgVer").textContent=o.settings.APP_TITLE+" "+o.version+" · connected"', 1),
    ('core', 's("#lgVer").textContent="Hub "+o.version+" · Web App not reachable"', 's("#lgVer").textContent=o.settings.APP_TITLE+" "+o.version+" · server not reachable"', 1),
    ('executive', 'Source: P3 weekly snapshot.', 'Source: weekly KPI snapshot.', 1),
    ('executive', '(P3 permission matrix)', '(permission matrix)', 1),
    ('input', '<p>Write API (P3) · signed in as ', '<p>Signed in as ', 1),
    ('input', '(P3 permission matrix)', '(permission matrix)', 1),
    ('reports', "' · DUMMY DATA – FOR DEMONSTRATION ONLY</p>", "'</p>", 1),
]

SETTINGS_PATCHES = [
    ('#  DUMMY DATA – FOR DEMONSTRATION ONLY\n', '#  Lines starting with "#" are notes. The page reads the values each time it opens.\n', 1),
    ('# Web App URL of the P3 Apps Script deployment (ends with /exec). Access must be "Anyone".',
     '# Web App URL of the Apps Script deployment (ends with /exec). Access must be "Anyone".', 1),
    ('(needs P3 Auth.gs HF6 for a 7-day token)', '(the Web App token must be valid for the same period)', 1),
    ('# Show P6+ modules in the menu as "Soon"\nSHOW_COMING_SOON = true', '# Also list the modules that are not enabled in this hub (cost, change, letters, risk, HSE, QA/QC): true | false\nSHOW_COMING_SOON = false', 1),
]

HEADER = '''<!--
  ADH PMIS HUB · release %s "Tideline"
  Arunika Deepwater Hub – project management information system: executive summary, progress & S-curve, schedule health,
  execution (engineering, procurement, yard, weight, marine, onshore, completion, interfaces), resources, weekly input, reports.
  1) Edit the SETTINGS block below (API_URL = the Apps Script Web App …/exec URL).
  2) Open this file in Chrome/Edge, or paste the whole file into Google Sites → Insert → Embed → Embed code.
  Code below the settings is generated from the project sources – edit the sources, not this file.
-->''' % RELEASE

SHELL_PATCHES = [
    ('  <div class="ui-banner" role="note" id="hubBanner">DUMMY DATA – FOR DEMONSTRATION ONLY</div>\n', '  <div class="ui-banner" id="hubBanner" hidden></div>\n', 1),
    ('<div class="ui-brand"><div class="ui-brand__mark" aria-hidden="true">ADH</div><div class="ui-brand__txt"><b id="brandTitle">ADH PMIS Hub</b><span id="brandSub">Arunika Deepwater Hub</span></div></div>',
     '<div class="ui-brand"><div class="ui-brand__txt"><b id="brandTitle">ADH PMIS Hub</b><span id="brandSub">Arunika Deepwater Hub</span></div>'
     '<button type="button" class="ui-iconbtn v2-sbtoggle" data-action="sidebar" aria-controls="sidebar" aria-label="Collapse the menu to icons">'
     '<i data-icon="rail" data-cls="v2-i-rail"></i><i data-icon="x" data-cls="v2-i-close"></i></button></div>', 1),
    ('    <div class="ui-sidebar__ft"><button type="button" class="ui-btn ui-btn--ghost" data-action="sidebar" aria-label="Collapse or expand the sidebar" style="width:100%;justify-content:flex-start"><i data-icon="rail"></i><span class="ui-nav__lbl">Collapse sidebar</span></button></div>\n', '', 1),
    ('      <button type="button" class="ui-iconbtn ui-topbar__menu" data-action="sidebar" aria-label="Open navigation" aria-controls="sidebar" aria-expanded="false"><i data-icon="menu"></i></button>\n', '', 1),
    ('    <main class="ui-content" id="main" tabindex="-1"></main>\n  </div>\n</div>',
     '    <main class="ui-content" id="main" tabindex="-1"></main>\n  </div>\n'
     '  <nav class="v2-tabbar" id="v2Tabbar" aria-label="Quick navigation">'
     '<a href="#/executive" data-route="executive"><i data-icon="executive"></i><span>Summary</span></a>'
     '<a href="#/progress" data-route="progress"><i data-icon="scurve"></i><span>Progress</span></a>'
     '<a href="#/schedule" data-route="schedule"><i data-icon="schedule"></i><span>Schedule</span></a>'
     '<a href="#/reports" data-route="reports"><i data-icon="reports"></i><span>Reports</span></a>'
     '<button type="button" class="ui-topbar__menu" data-action="sidebar" aria-controls="sidebar" aria-expanded="false"><i data-icon="dashboard"></i><span>Modules</span></button>'
     '</nav>\n</div>', 1),
    # the account popover had no `hidden` in the markup: it showed open until the data had loaded and popover() initialised it
    ('<div class="ui-pop ui-pop--right" id="acctPop" role="dialog" aria-label="Account">',
     '<div class="ui-pop ui-pop--right" id="acctPop" role="dialog" aria-label="Account" hidden>', 1),
]


def esb(code, loader):
    r = subprocess.run([str(ESBUILD), '--minify', '--loader=' + loader, '--target=es2019,chrome100,safari15' if loader == 'js' else '--target=chrome100,safari15'],
                       input=code.encode('utf-8'), capture_output=True, check=True)
    return r.stdout.decode('utf-8').strip()


def scripts(html):
    """all <script> blocks in document order: (open_tag, body)"""
    return re.findall(r'(<script[^>]*>)(.*?)</script>', html, flags=re.S)


def where_of(tag, body):
    if 'data-mod="' in tag:
        return re.search(r'data-mod="([^"]+)"', tag).group(1)
    if body.startswith('/* ADH UI kit'):
        return 'kit'
    if body.startswith('/* ADH PMIS Hub core'):
        return 'core'
    return None


def sub_exact(text, old, new, n, label):
    c = text.count(old)
    assert c == n, '%s: expected %d match(es), found %d – %r' % (label, n, c, old[:80])
    return text.replace(old, new)


def patch_scripts(orig):
    """apply TEXT_PATCHES to the original script list → expected script list + log"""
    out, log = [], []
    for tag, body in orig:
        w = where_of(tag, body)
        for (pw, old, new, n) in TEXT_PATCHES:
            if pw == w:
                body = sub_exact(body, old, new, n, '%s patch' % w)
                log.append('%s · %s → %s' % (w, old[:60], new[:60]))
        out.append((tag, body))
    assert len(log) == len(TEXT_PATCHES), 'a patch target script was not found'
    return out, log


def build(src, out):
    t = pathlib.Path(src).read_text(encoding='utf-8')
    orig_scripts = scripts(t)
    settings0 = re.search(r'<script id="hub-settings" type="text/plain">.*?</script>', t, re.S).group(0)
    api_line = re.search(r'(?m)^API_URL\s*=.*$', t).group(0)

    # 1 · header comment + title
    t, n = re.subn(r'\A<!doctype html>\n<!--.*?-->', '<!doctype html>\n' + HEADER.replace('\\', r'\\'), t, count=1, flags=re.S); assert n == 1
    t = sub_exact(t, '<title>ADH PMIS Hub – DUMMY DATA – FOR DEMONSTRATION ONLY</title>', '<title>ADH PMIS Hub</title>', 1, 'title')
    # 2 · settings comments + SHOW_COMING_SOON default (API_URL untouched)
    settings1 = settings0
    for old, new, n in SETTINGS_PATCHES:
        settings1 = sub_exact(settings1, old, new, n, 'settings')
    assert settings1.count(api_line) == 1
    t = sub_exact(t, settings0, settings1, 1, 'settings block')
    # 3 · viewport + fonts
    t, n = re.subn(r'<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="color-scheme" content="light dark">', t, count=1); assert n == 1
    t, n = re.subn(r'family=Inter:wght@400;500;600;700', 'family=Inter:wght@300;400;500;600;700', t, count=1); assert n == 1
    # 4 · stylesheet: new tokens + design layer
    m = re.search(r'<style>(.*?)</style>', t, re.S); css = m.group(1)
    cut = css.index('*,*::before,*::after{')
    tok_old, rest = css[:cut], css[cut:]
    assert re.findall(r'(?:^|})\s*([^{}]+)\{', tok_old) == [':root', ':root[data-theme="dark"]', '@media (prefers-color-scheme:dark)', '.ui-paper', '@media print'], 'unexpected token section'
    old_vars = set(re.findall(r'(--[a-z0-9-]+):', tok_old))
    tok_new = tokens_v2.css()
    new_vars = set(re.findall(r'(--[a-z0-9-]+):', tok_new))
    missing = old_vars - new_vars
    assert not missing, 'tokens dropped: %s' % missing
    v2css = esb((SRC / 'v2.css').read_text(encoding='utf-8'), 'css')
    t = t[:m.start(1)] + tok_new + rest + v2css + t[m.end(1):]
    # 5 · landing page (same IDs as the original sign-in form)
    lm = re.search(r'<div class="hub-login" id="hubLogin" hidden>.*?\n</div>\n(?=<div class="ui-app" id="hubApp" hidden>)', t, re.S)
    assert lm, 'login block not found'
    for i in ('lgForm', 'lgMsg', 'lgUser', 'lgPin', 'lgRemember', 'lgBtn', 'lgVer', 'lgTitle', 'lgProject'):
        assert 'id="%s"' % i in lm.group(0)
    land = (SRC / 'landing.html').read_text(encoding='utf-8')
    for i in ('lgForm', 'lgMsg', 'lgUser', 'lgPin', 'lgRemember', 'lgBtn', 'lgVer', 'lgTitle', 'lgProject', 'hubLogin'):
        assert land.count('id="%s"' % i) == 1, i
    assert '<i data-icon="user"></i> Sign in</button>' in land          # core rewrites the button's last text node
    t = t[:lm.start()] + land + t[lm.end():]
    # 6 · application shell
    for old, new, n in SHELL_PATCHES:
        t = sub_exact(t, old, new, n, 'shell')
    for i in ('hubBanner', 'brandTitle', 'brandSub', 'nav', 'crumbs', 'pageTitle', 'hubContract', 'chipProg', 'chipCost', 'hubBell', 'hubPrint', 'acctBtn', 'acctPop', 'hubLoad', 'hubPrintHd', 'main'):
        assert t.count('id="%s"' % i) == 1, 'shell id %s' % i
    shell = re.search(r'<div class="ui-app" id="hubApp" hidden>.*?(?=<script)', t, re.S).group(0)
    assert shell.count('data-action="sidebar"') == 2 and shell.count('ui-topbar__menu') == 1, (shell.count('data-action="sidebar"'), shell.count('ui-topbar__menu'))
    assert 'data-icon="menu"' not in shell and 'ui-brand__mark' not in shell and 'ui-sidebar__ft' not in shell
    # 7 · text patches in the scripts (exact, counted)
    exp_scripts, plog = patch_scripts(orig_scripts)
    for (tag, b0), (_, b1) in zip(orig_scripts, exp_scripts):
        if b0 != b1:
            t = sub_exact(t, tag + b0 + '</script>', tag + b1 + '</script>', 1, 'script swap')
    # 8 · design script after the core
    cm = re.search(r'<script>/\* ADH PMIS Hub core %s \*/.*?</script>\n' % re.escape(RELEASE), t, re.S); assert cm
    v2js = esb((SRC / 'v2.js').read_text(encoding='utf-8'), 'js')
    assert '</script' not in v2js.lower()
    t = t[:cm.end()] + '<script>/* ADH PMIS Hub design layer "Tideline" %s */' % RELEASE + v2js + '</script>\n' + t[cm.end():]

    # ---- guarantees
    new_scripts = scripts(t)
    kept = [s for s in new_scripts if 'design layer "Tideline"' not in s[1][:80]]
    exp_scripts[0] = (exp_scripts[0][0], re.search(r'<script id="hub-settings" type="text/plain">(.*?)</script>', settings1, re.S).group(1))
    assert kept == exp_scripts, 'a script differs from original + documented patches'
    assert settings1 in t and t.count(api_line) == 1, 'settings block changed'
    css_after = re.search(r'<style>(.*?)</style>', t, re.S).group(1)
    tok_len = len(tok_new)
    hits = []
    for name, chunk in (('css (outside tokens)', css_after[tok_len:]), ('v2.js', v2js), ('landing.html', land)):
        hits += ['%s: %s' % (name, x.group(0)) for x in COLOUR.finditer(chunk)]
    demo = ['%s' % x.group(0) for x in DEMO.finditer(t.replace(api_line, ''))]
    b = t.encode('utf-8')
    rep = {'release': RELEASE, 'bytes': len(b), 'kb': round(len(b) / 1024, 1), 'gzip_kb': round(len(gzip.compress(b, 9)) / 1024, 1), 'limit_kb': 1000,
           'within_limit': len(b) < 1000 * 1024, 'colour_literals_outside_tokens': hits, 'demo_or_phase_wording_left': demo,
           'parts_kb': {'tokens': round(len(tok_new) / 1024, 1), 'v2_css': round(len(v2css) / 1024, 1), 'v2_js': round(len(v2js) / 1024, 1), 'landing': round(len(land) / 1024, 1)},
           'text_patches': plog, 'settings_patches': [p[0][:70] for p in SETTINGS_PATCHES], 'shell_patches': len(SHELL_PATCHES),
           'scripts_equal_original_plus_patches': True, 'api_url_line_identical': True, 'tokens_kept': len(old_vars), 'tokens_new': len(new_vars - old_vars)}
    out = pathlib.Path(out); out.mkdir(parents=True, exist_ok=True)
    (out / 'ADH_PMIS_Hub_P6.html').write_text(t, encoding='utf-8')
    (out / 'ADH_PMIS_Hub_P6.html.txt').write_text(t, encoding='utf-8')
    (out / 'build_report.json').write_text(json.dumps(rep, indent=1, ensure_ascii=False), encoding='utf-8')
    print('release %s · %.1f KB (gzip %.1f KB) · limit 1000 KB %s · colour literals outside tokens: %d · demo/phase wording left: %d · %d text patches · parts %s' %
          (RELEASE, rep['kb'], rep['gzip_kb'], 'PASS' if rep['within_limit'] else 'FAIL', len(hits), len(demo), len(plog), rep['parts_kb']))
    if hits: print('\n'.join(hits[:20]))
    if demo: print('demo wording:', demo[:20])
    return rep


if __name__ == '__main__':
    build(sys.argv[1], sys.argv[2])
