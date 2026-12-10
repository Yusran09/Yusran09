"""Release gates for the P7 hub. Prints one line per gate and exits 1 when any gate fails.
usage: python -I p7_gates.py <input hub (from chat)> <built hub>"""
import collections, os, re, sys

inp, out = sys.argv[1:3]
a = open(inp, encoding='utf-8').read()
b = open(out, encoding='utf-8').read()
FAILS = []


def gate(name, ok, info=''):
    print('%-4s %s%s' % ('PASS' if ok else 'FAIL', name, (' – ' + info) if info else ''))
    if not ok: FAILS.append(name)


# 1. the settings block (Web App URL) leaves the build untouched
api = lambda t: [ln for ln in t.split('\n') if re.match(r'\s*API_URL\s*=', ln)]
gate('API_URL line byte-identical to the input', api(a) == api(b) and len(api(b)) == 1)
sb = lambda t: (re.search(r'<script id="hub-settings" type="text/plain">.*?</script>', t, re.S) or [None])[0]
gate('settings block identical to the input', sb(a) is not None and sb(a) == sb(b))

# 2. size
kb = os.path.getsize(out) / 1024
gate('size under 1000 KB', kb < 1000, '%.1f KB' % kb)

# 3. P7 code: tokens only, no colour literals
root = re.search(r'<style>(:root\{.*?)</style>', b, re.S).group(1)
defined = set(re.findall(r'(--[a-z0-9-]+)\s*:', root))
css = re.search(r'<style id="p7-css">(.*?)</style>', b, re.S).group(1)
i0 = b.find('/* ADH PMIS Hub Cost & EVM layer'); js = b[i0:b.find('</script>', i0)]
mods = re.findall(r'<script type="text/x-adh-module" data-mod="(cost|evm|ca|cashflow|change|risk|impact)"[^>]*>(.*?)</script>', b, re.S)
gate('seven P7 page modules present', len(mods) == 7, ', '.join(n for n, _ in mods))
code = css + js + ''.join(x for _, x in mods)
missing = sorted(set(re.findall(r'var\((--[a-z0-9-]+)', code)) - defined)
gate('every token P7 uses is defined', not missing, ', '.join(missing))
lit = collections.Counter(re.findall(r'#[0-9A-Fa-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)', code))
gate('no colour literals in P7 code', not lit, str(lit.most_common(5)))

# 4. wording that would reach the screen (comments removed first)
text = re.sub(r'/\*.*?\*/', ' ', code, flags=re.S)
text = re.sub(r'(?m)(^|[\s;{}(,])//[^\n]*', r'\1', text)
rules = re.findall(r'\b[DSRX]-\d\d\b|§\s?\d|\bAppendix [AB]\b', text)
gate('no rule IDs in P7 strings', not rules, str(collections.Counter(rules).most_common(5)))
dev = re.findall(r'(?<![.\w])(demo|Demo|DEMO|mock|Mock|soon|Soon|TODO|lorem|placeholder|dummy|Dummy|fixture|prototype)\b', text)   # not Array.prototype
gate('no demo or development wording in P7 strings', not dev, str(collections.Counter(dev).most_common(5)))

print('gates failed:', len(FAILS))
sys.exit(1 if FAILS else 0)
