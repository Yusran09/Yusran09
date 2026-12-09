"""Build gate: the design-layer parts share one function scope, so a top-level name defined in two parts silently replaces
the earlier one. Fails (exit 1) on any duplicate top-level function or var name. usage: python3 -I dupnames.py <src_dir> <part> ..."""
import re, sys, collections, pathlib
src = pathlib.Path(sys.argv[1]); defs = collections.defaultdict(list)
for f in sys.argv[2:]:
    for i, line in enumerate((src / f).read_text(encoding='utf-8').split('\n'), 1):
        m = re.match(r'^  function ([A-Za-z_$][\w$]*)\s*\(', line)
        if m: defs[m.group(1)].append('%s:%d' % (f, i))
        m = re.match(r'^  var (.*)$', line)
        if not m: continue
        body, depth, expect, j = m.group(1), 0, True, 0
        while j < len(body):
            ch = body[j]
            if ch in '([{': depth += 1
            elif ch in ')]}': depth -= 1
            elif ch in '\'"':
                q = ch; j += 1
                while j < len(body) and body[j] != q: j += 2 if body[j] == '\\' else 1
            elif depth == 0 and ch == ',': expect = True
            elif depth == 0 and ch == ';': break
            elif depth == 0 and expect and re.match(r'[A-Za-z_$]', ch):
                n = re.match(r'[A-Za-z_$][\w$]*', body[j:]).group(0); defs[n].append('%s:%d' % (f, i)); j += len(n); expect = False; continue
            j += 1
dups = {k: v for k, v in defs.items() if len(v) > 1}
for k, v in sorted(dups.items()): print('duplicate top-level name %s: %s' % (k, ', '.join(v)))
sys.exit(1 if dups else 0)
