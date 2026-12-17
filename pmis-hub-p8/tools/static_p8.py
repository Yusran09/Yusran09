"""Static screening of the P8 code in a hub: tokens, colour literals, and wording that reaches the screen (comments removed)."""
import collections, re, sys
s = open(sys.argv[1], encoding='utf-8').read()
root = re.search(r'<style>(:root\{.*?)</style>', s, re.S).group(1)
defined = set(re.findall(r'(--[a-z0-9-]+)\s*:', root))
css = re.search(r'<style id="p8-css">(.*?)</style>', s, re.S).group(1)
i0 = s.find('/* ADH PMIS Hub Recovery layer 1.6'); js = s[i0:s.find('</script>', i0)]
mod = re.search(r'<script type="text/x-adh-module" data-mod="recovery"[^>]*>(.*?)</script>', s, re.S).group(1)
code = css + js + mod
print('tokens used but not defined:', sorted(set(re.findall(r'var\((--[a-z0-9-]+)', code)) - defined))
print('own custom properties defined in P8 code:', sorted(set(re.findall(r'(--[a-z0-9-]+)\s*:', code)))[:20])
print('colour literals:', collections.Counter(re.findall(r'#[0-9A-Fa-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)', code)).most_common(12))
def strip(t):
    t = re.sub(r'/\*.*?\*/', ' ', t, flags=re.S)
    return re.sub(r'(?m)(^|[\s;{}(,])//[^\n]*', r'\1', t)
for name, part in (('layer', js), ('module', mod)):
    t = strip(part)
    lits = re.findall(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`", t)
    strs = [a or b or c for a, b, c in lits]
    def hits(rx):
        c = collections.Counter()
        for x in strs:
            for m in re.finditer(rx, x): c[m.group(0)] += 1
        return c.most_common(25)
    print('\n==', name, '- string literals:', len(strs))
    print(' phase refs P0-P10:', hits(r'\bP(?:[0-9]|10)\b'))
    print(' rule/param IDs:', hits(r'\b(?:CR|R-REC|A-RCV|A-P8|MOD|R-LTR|D|S|R|X)-\d+\b|\bR-REC-\d+\b|§\s?\d|Appendix'))
    print(' dev/demo words:', hits(r'(?i)\b(?:demo|dummy|mock|placeholder|lorem|todo|fixture|synthetic|prototype|soon|golden|test)\b'))
    print(' table/column names in text:', hits(r'\b(?:fact|dim|recovery)_[a-z_]+\b'))
    print(' raw CAPS words:', hits(r'\b[A-Z]{3,}(?:_[A-Z0-9]+)*\b'))
