"""Compare script/style blocks of two hub files: identical, changed (same first 120 chars) or new/removed."""
import re, sys, hashlib
def blocks(path):
    s = open(path, encoding='utf-8').read(); out = []
    for m in re.finditer(r'<(script|style)(\s[^>]*)?>', s):
        tag = m.group(1); end = s.find('</' + tag + '>', m.end())
        out.append((tag, (m.group(2) or '').strip(), s[m.end():end]))
    return s, out
sa, a = blocks(sys.argv[1]); sb, b = blocks(sys.argv[2])
mask = lambda t: re.sub(r'https?://[^"\'\s)]+', '<URL>', t)
ha = {hashlib.sha1(x[2].encode()).hexdigest(): x for x in a}
ka = {x[2][:120]: x for x in a}
used = set()
for tag, attr, body in b:
    h = hashlib.sha1(body.encode()).hexdigest()
    lab = '%-6s %-44s %8d' % (tag, attr[:44], len(body.encode()))
    if h in ha: print('SAME   ', lab); used.add(h)
    elif body[:120] in ka: o = ka[body[:120]]; used.add(hashlib.sha1(o[2].encode()).hexdigest()); print('CHANGED', lab, 'was', len(o[2].encode()), '|', mask(body[:70]).replace('\n', ' '))
    else: print('NEW    ', lab, '|', mask(body[:70]).replace('\n', ' '))
for h, x in ha.items():
    if h not in used: print('GONE   ', '%-6s %-44s %8d' % (x[0], x[1][:44], len(x[2].encode())), '|', mask(x[2][:70]).replace('\n', ' '))
api = lambda t: [ln for ln in t.split('\n') if re.match(r'\s*API_URL\s*=', ln)]
print('API_URL line identical:', api(sa) == api(sb), '| count', len(api(sa)), len(api(sb)), '| line no', [i + 1 for i, ln in enumerate(sb.split('\n')) if re.match(r'\s*API_URL\s*=', ln)])
sb_ = lambda t: (re.search(r'<script id="hub-settings" type="text/plain">.*?</script>', t, re.S) or [None])[0]
print('settings block identical:', sb_(sa) == sb_(sb))
