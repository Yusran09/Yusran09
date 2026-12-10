import re, sys, collections
src = open(sys.argv[1], encoding='utf-8').read()
mask = lambda t: re.sub(r'https?://[^"\'\s)]+', '<URL>', t)
# 1. tokens defined in :root (light) and the dark blocks
root = re.search(r'<style>(:root\{.*?)</style>', src, re.S).group(1)
defined = set(re.findall(r'(--[a-z0-9-]+)\s*:', root))
# P7 css + P7 JS + P7 modules
p7css = re.search(r'<style id="p7-css">(.*?)</style>', src, re.S).group(1)
i0 = src.find('/* ADH PMIS Hub Cost & EVM layer 1.5'); i1 = src.find('</script>', i0)
p7js = src[i0:i1]
mods = re.findall(r'<script type="text/x-adh-module" data-mod="(cost|evm|ca|cashflow|change|risk|impact)"[^>]*>(.*?)</script>', src, re.S)
p7all = p7css + p7js + ''.join(b for _, b in mods)
used = set(re.findall(r'var\((--[a-z0-9-]+)', p7all))
print('tokens used by P7 but not defined in the hub stylesheet:', sorted(used - defined))
# 2. colour literals in P7 code
lit = re.findall(r'#[0-9A-Fa-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)', p7all)
cnt = collections.Counter(lit)
print('colour literals in P7 css/js/modules:', cnt.most_common(30))
# 3. wording
for w in ['demo', 'Demo', 'DEMO', 'mock', 'Mock', 'phase', 'Phase', 'P7', 'soon', 'Soon', 'TODO', 'lorem', 'placeholder', 'dummy', 'Dummy', 'synthetic', 'Synthetic', 'fixture']:
    hits = [m.start() for m in re.finditer(r'\b' + w + r'\b', p7all)]
    if hits:
        ex = [mask(p7all[max(0, h - 50):h + 60]).replace('\n', ' ') for h in hits[:3]]
        print(f'wording {w!r}: {len(hits)} e.g.', ex)
# 4. module list & sizes
print('P7 modules:', [(n, len(b)) for n, b in mods])
print('total bytes', len(src.encode()))
