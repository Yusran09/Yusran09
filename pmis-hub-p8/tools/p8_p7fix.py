"""Apply the P7 screening fixes to a P8 hub. The P8 blocks (stylesheet, recovery layer, recovery module) are set aside
first, so the P7 fixes see exactly the P7 code they were written for; the P8 blocks are then put back unchanged.
usage: python -I p8_p7fix.py <in.html> <out.html> <path to p7_fix.py>"""
import os, subprocess, sys, tempfile

src, dst, p7fix = sys.argv[1:4]
s = open(src, encoding='utf-8').read()
MARKS = [('<style id="p8-css">', '</style>'),
         ('<script>/* ADH PMIS Hub Recovery layer 1.6', '</script>'),
         ('<script type="text/x-adh-module" data-mod="recovery"', '</script>')]
kept = []
for i, (start, end) in enumerate(MARKS):
    assert s.count(start) == 1, 'P8 block not found once: ' + start
    a = s.index(start); a = s.index('>', a) + 1          # body starts after the opening tag
    b = s.index(end, a)
    tok = '@@P8-BLOCK-%d@@' % i
    kept.append((tok, s[a:b]))
    s = s[:a] + tok + s[b:]
fd, tmp_in = tempfile.mkstemp(suffix='.html'); os.close(fd)
fd, tmp_out = tempfile.mkstemp(suffix='.html'); os.close(fd)
try:
    open(tmp_in, 'w', encoding='utf-8').write(s)
    r = subprocess.run([sys.executable, '-I', p7fix, tmp_in, tmp_out], capture_output=True, text=True)
    sys.stdout.write(r.stdout.replace(tmp_out, '<tmp>'))
    if r.returncode:
        sys.stderr.write(r.stderr); raise SystemExit('P7 fixes failed')
    t = open(tmp_out, encoding='utf-8').read()
finally:
    os.remove(tmp_in); os.remove(tmp_out)
for tok, body in kept:
    assert t.count(tok) == 1, 'placeholder lost: ' + tok
    t = t.replace(tok, body)
open(dst, 'w', encoding='utf-8').write(t)
print('P7 fixes applied, P8 blocks restored ->', os.path.basename(dst), len(t.encode('utf-8')), 'bytes')
