"""P8 test double = the P5 Web App test double + what the Recovery plan page needs:
- boolean literals in where clauses (is_workday = true), as the Web App accepts them;
- lenient reads: unknown table -> 0 rows, unknown columns -> empty;
- user vmc-eng (Engineer, K1) with write rights on the recovery tables (MOD-16) and letters (MOD-17);
- write (RECOVERY_PLAN / RECOVERY_ACTION / RECOVERY_TRACKING) and letter.create, accepted in memory.
usage: python3 -I p8_mockapi.py <port> <pins.json> <dataset>          (P5 mock from $P5_MOCK or ../../pmis-hub-p7/tools)"""
import importlib.util, json, os, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
P5 = os.environ.get('P5_MOCK') or str(HERE.parent.parent / 'pmis-hub-p7' / 'tools' / 'p5_mockapi.py')
spec = importlib.util.spec_from_file_location('p5mock', P5); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
T = m.TABLES

# user with write rights on the recovery module
m.USERS['vmc-eng'] = dict(display_name="Engineer (VMC)", role_code='ENGINEER', obs_code='ADH-ENG', entity_id='ADH', contract_scope='K1')
m.PIN_PLAIN['vmc-eng'] = m.new_pin(); m.USERS['vmc-eng']['pin_hash'] = m.h(m.PIN_PLAIN['vmc-eng'])
tmp = m.PINS + '.tmp'
with open(tmp, 'w') as f: json.dump(m.PIN_PLAIN, f)
os.chmod(tmp, 0o600); os.replace(tmp, m.PINS)
PERM = {'vmc-eng': {'MOD-16': 'K1:A', 'MOD-17': 'K1:W'}}

orig_where = m.parse_where
def parse_where(s, cols):
    return orig_where(re.sub(r"(=|!=|<>)\s*(true|false)\b", lambda x: "%s '%s'" % (x.group(1), x.group(2).upper()), s, flags=re.I), cols)
m.parse_where = parse_where

orig_read = m.read
def read(req, u):
    name = str(req.get('table') or '')
    sel = [c.strip() for c in str(req.get('select') or '').split(',') if c.strip()]
    if name not in T:
        return {'table': name, 'columns': sel, 'rows': [], 'total': 0, 'limit': int(req.get('limit') or 5000), 'offset': int(req.get('offset') or 0), 'next_offset': None}
    cols = T[name]['columns']; bad = [c for c in sel if c not in cols]
    if not bad: return orig_read(req, u)
    req2 = dict(req, select=','.join([c for c in sel if c in cols] or cols[:1]))
    out = orig_read(req2, u); oc = out['columns']
    out['rows'] = [[dict(zip(oc, r)).get(c) for c in sel] for r in out['rows']]; out['columns'] = sel
    return out
m.read = read

WRITES = []
PLUG = None                                                                  # further actions for the tests of a later release: $MOCK_PLUG = a file with handle(req, m)
if os.environ.get('MOCK_PLUG'):
    ps = importlib.util.spec_from_file_location('plug', os.environ['MOCK_PLUG']); PLUG = importlib.util.module_from_spec(ps); ps.loader.exec_module(PLUG)
orig_handle = m.handle
def handle(req):
    a = req.get('action')
    if PLUG:
        out = PLUG.handle(req, m)
        if out is not None: return out
    if a in ('whoami', 'write', 'letter.create'):
        u = m.user_of(req)
        if a == 'whoami': return {'user': u, 'permissions': PERM.get(u['username'], {'MOD-16': 'ALL:R', 'MOD-17': 'ALL:R'})}
        if PERM.get(u['username'], {}).get('MOD-16' if a == 'write' else 'MOD-17', '').split(':')[-1] not in ('W', 'A'):
            raise m.ApiError('FORBIDDEN_ROLE', 'No write permission')
        if a == 'write':
            rows = req.get('rows') or []
            for r in rows:
                if r.get('track_week') and __import__('datetime').date.fromisoformat(str(r['track_week'])[:10]).weekday() != 4:
                    raise m.ApiError('VALIDATION_FAILED', 'track_week must be a Friday')
            WRITES.append({'type': req.get('type'), 'rows': len(rows)})
            return {'written': len(rows), 'type': req.get('type')}
        return {'letter_no': 'K1-LT-DRAFT-%03d' % (len(WRITES) + 1), 'status': 'DRAFT'}
    return orig_handle(req)
m.handle = handle

srv = m.http.server.ThreadingHTTPServer(('127.0.0.1', m.PORT), m.H)
print('P8 test double on :%d · tables %d · dataset %s' % (m.PORT, len(T), m.DS), flush=True)
srv.serve_forever()
