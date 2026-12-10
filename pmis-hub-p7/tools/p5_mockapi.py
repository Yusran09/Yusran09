"""ADH PMIS P5 – local test double of the P3 Web App (Apps Script doPost) for the hub tests.
Same protocol as P3: POST text/plain JSON {action, token, ...} → {ok:true, data} | {ok:false, error:{code, message}}.
Actions: ping · login {username, pin, remember} · whoami · meta · read {table, select, where, limit, offset} · pin.change {old_pin, new_pin} · logout.
Row security as P3 Auth.gs: one role per user, contract scope ('ALL' or 'K1;K2'), Company cost/impact tables FORBIDDEN_ROLE for CONTRACTOR.
Test accounts get random PINs written to <pins.json> (test use only – never commit or share that file).
usage: python3 tools/p5_mockapi.py <port> <pins.json> <ADH_FPSO_Master_Dataset>          DUMMY DATA – FOR DEMONSTRATION ONLY"""
import csv, datetime as dt, hashlib, http.server, json, os, re, secrets, sys, threading

PORT, PINS, DS = int(sys.argv[1]), sys.argv[2], sys.argv[3]
VERSION = 'P3 v1.0.1 (test double)'
TZ = dt.timezone(dt.timedelta(hours=7))
LOCK = threading.Lock()
FOLDERS = ('MASTER', 'SCHEDULE', 'EXECUTION', 'COST', 'CONTRACT')
NUM = re.compile(r'^-?\d+(\.\d+)?([eE][-+]?\d+)?$')
KEEP_TEXT = {'module_no', 'week_ending', 'month_end', 'snapshot_id', 'activity_id', 'wp_id', 'ca_id', 'kpi_id', 'scope_id', 'risk_id', 'trade_code'}


def cell(col, v):
    if col in KEEP_TEXT or col.endswith('_id') or col.endswith('_no') or col.endswith('_code'): return v
    if NUM.match(v or ''):
        f = float(v); return int(f) if f.is_integer() and 'e' not in v.lower() and '.' not in v else f
    return v


TABLES = {}
for fo in FOLDERS:
    for fn in sorted(os.listdir(os.path.join(DS, fo))):
        if not fn.endswith('.csv'): continue
        name = fn[:-4].split('__')[0]                                       # partitions <table>__<part>.csv are one logical table
        with open(os.path.join(DS, fo, fn), encoding='utf-8-sig') as f:
            rd = csv.reader(f); cols = next(rd); rows = [[cell(c, v) for c, v in zip(cols, r)] for r in rd]
        t = TABLES.setdefault(name, {'columns': cols, 'rows': []})
        if t['columns'] != cols: raise SystemExit('partition columns differ: ' + fn)
        t['rows'] += rows
META = json.load(open(os.path.join(DS, 'meta.json'), encoding='utf-8'))

USERS = {'ald-pcm': dict(display_name='Project Controls Manager', role_code='CO_PMT', obs_code='ADH-PMT-PC', entity_id='ADH', contract_scope='ALL'),
         'ald-sc': dict(display_name='Steering Committee Chair', role_code='EXECUTIVE', obs_code='ADH-SC', entity_id='ADH', contract_scope='ALL'),
         'ald-risk': dict(display_name='Risk & Controls Engineer', role_code='CO_PMT', obs_code='ADH-PMT-RSK', entity_id='ADH', contract_scope='ALL'),
         'skoc-pc': dict(display_name='SKOC Project Controls', role_code='CONTRACTOR', obs_code='SKOC-PC', entity_id='SKOC', contract_scope='K1')}
CONTRACTOR_DENY = {'fact_evm_monthly', 'fact_eac_monthly', 'fact_impact', 'fact_contingency', 'fact_risk'}
SESS, FAILS, CACHE = {}, {}, {}


def h(p): return hashlib.sha256(('adh-test|' + p).encode()).hexdigest()


def weak(p):
    return not re.match(r'^\d{6,12}$', p) or re.match(r'^(\d)\1+$', p) or p in '01234567890123456789' or p in '98765432109876543210'


def new_pin():
    while True:
        p = '%06d' % secrets.randbelow(10 ** 6)
        if not weak(p) and p != '000000': return p


PIN_PLAIN = {u: new_pin() for u in USERS}
for u, x in USERS.items(): x['pin_hash'] = h(PIN_PLAIN[u])
tmp = PINS + '.tmp'
with open(tmp, 'w') as f: json.dump(PIN_PLAIN, f)
os.chmod(tmp, 0o600); os.replace(tmp, PINS)


class ApiError(Exception):
    def __init__(self, code, msg): super().__init__(msg); self.code = code


def public(u): x = USERS[u]; return {'username': u, 'display_name': x['display_name'], 'role_code': x['role_code'], 'obs_code': x['obs_code'], 'entity_id': x['entity_id'], 'contract_scope': x['contract_scope']}


def fmt(d): return d.astimezone(TZ).strftime('%Y-%m-%d %H:%M:%S')


def user_of(req):
    t = req.get('token')
    if not t: raise ApiError('AUTH_REQUIRED', 'Sign in first.')
    s = SESS.get(h(t))
    if not s: raise ApiError('AUTH_REQUIRED', 'Unknown session – sign in again.')
    if s['exp'] <= dt.datetime.now(TZ): SESS.pop(h(t), None); raise ApiError('SESSION_EXPIRED', 'Your session has expired.')
    return s['user']


# ------------------------------------------------------------------ where-clause (subset used by the hub: = != < <= > >= in (...) and or, parentheses)
TOK = re.compile(r"\s*(?:(\()|(\))|(,)|('(?:[^']|'')*')|(<=|>=|!=|<>|=|<|>)|(-?\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*))")


def tokens(s):
    out, i = [], 0
    while i < len(s):
        m = TOK.match(s, i)
        if not m or m.end() == i:
            if s[i:].strip() == '': break
            raise ApiError('VALIDATION_FAILED', 'Cannot parse where near: ' + s[i:i + 20])
        i = m.end()
        lp, rp, cm, st, op, nu, wd = m.groups()
        out.append(('(' if lp else ')' if rp else ',' if cm else 'S' if st else 'O' if op else 'N' if nu else 'W', st[1:-1].replace("''", "'") if st else (op or nu or wd or lp or rp or cm)))
    return out


def parse_where(s, cols):
    tk, pos = tokens(s), [0]
    peek = lambda: tk[pos[0]] if pos[0] < len(tk) else (None, None)
    def take(kind=None, val=None):
        t = peek()
        if t[0] is None or (kind and t[0] != kind) or (val and str(t[1]).lower() != val): raise ApiError('VALIDATION_FAILED', 'Bad where clause: ' + s)
        pos[0] += 1; return t
    def value():
        t = take();
        if t[0] == 'S': return t[1]
        if t[0] == 'N': return float(t[1])
        raise ApiError('VALIDATION_FAILED', 'Expected a value in where clause')
    def comp():
        if peek()[0] == '(':
            take('('); e = disj(); take(')'); return e
        c = take('W')[1]
        if c not in cols: raise ApiError('VALIDATION_FAILED', 'Unknown column in where: ' + c)
        i = cols.index(c)
        if str(peek()[1]).lower() == 'in':
            take('W'); take('('); vals = [value()]
            while peek()[0] == ',': take(','); vals.append(value())
            take(')'); vs = set(str(v) if isinstance(v, str) else v for v in vals)
            return lambda r: (r[i] in vs) or (str(r[i]) in vs)
        op = take('O')[1]; v = value()
        def f(r, i=i, op=op, v=v):
            a = r[i]
            if isinstance(v, float):
                try: a = float(a)
                except (TypeError, ValueError): return False
            else: a = '' if a is None else str(a)
            return {'=': a == v, '!=': a != v, '<>': a != v, '<': a < v, '<=': a <= v, '>': a > v, '>=': a >= v}[op]
        return f
    def conj():
        e = comp()
        while str(peek()[1]).lower() == 'and': take('W'); a, b = e, comp(); e = (lambda r, a=a, b=b: a(r) and b(r))
        return e
    def disj():
        e = conj()
        while str(peek()[1]).lower() == 'or': take('W'); a, b = e, conj(); e = (lambda r, a=a, b=b: a(r) or b(r))
        return e
    e = disj()
    if pos[0] != len(tk): raise ApiError('VALIDATION_FAILED', 'Unexpected text in where clause')
    return e


def scope_filter(u, name, cols):
    sc = USERS[u['username']]['contract_scope'].upper()
    if sc == 'ALL': return None
    ks = set(sc.replace(',', ';').split(';'))
    if 'contract_id' in cols: i = cols.index('contract_id'); return lambda r: r[i] in ks
    if 'scope_id' in cols: i = cols.index('scope_id'); return lambda r: r[i] in ks
    if name == 'fact_interface':
        ok = {r[0] for r in TABLES['dim_interface']['rows'] if r[2] in ks or r[3] in ks}; return lambda r: r[0] in ok
    if 'provider_contract_id' in cols:
        a, b = cols.index('provider_contract_id'), cols.index('receiver_contract_id'); return lambda r: r[a] in ks or r[b] in ks
    return None


def read(req, u):
    name = str(req.get('table') or '')
    if name not in TABLES: raise ApiError('VALIDATION_FAILED', 'Unknown table ' + name)
    if u['role_code'] == 'CONTRACTOR' and name in CONTRACTOR_DENY:
        raise ApiError('FORBIDDEN_ROLE', 'Role CONTRACTOR has permission "-" on ' + name + ' for K0 – needs "R"')
    t = TABLES[name]; cols = t['columns']
    sel = [c.strip() for c in str(req.get('select') or '').split(',') if c.strip()] or cols
    bad = [c for c in sel if c not in cols]
    if bad: raise ApiError('VALIDATION_FAILED', 'Unknown column(s) ' + ', '.join(bad) + ' in ' + name)
    lim = int(req.get('limit') or 5000); off = int(req.get('offset') or 0)
    if not 1 <= lim <= 5000 or off < 0: raise ApiError('VALIDATION_FAILED', 'limit must be 1–5000 and offset ≥ 0')
    key = (name, u['contract_scope'], str(req.get('where') or ''))
    with LOCK: idx = CACHE.get(key)
    if idx is None:
        w = parse_where(req['where'], cols) if req.get('where') else None
        sf = scope_filter(u, name, cols)
        idx = [i for i, r in enumerate(t['rows']) if (sf is None or sf(r)) and (w is None or w(r))]
        with LOCK: CACHE[key] = idx
    pos = [cols.index(c) for c in sel]
    page = [[t['rows'][i][p] for p in pos] for i in idx[off:off + lim]]
    nxt = off + lim if off + lim < len(idx) else None
    return {'table': name, 'columns': sel, 'rows': page, 'total': len(idx), 'limit': lim, 'offset': off, 'next_offset': nxt}


def handle(req):
    a = req.get('action')
    if a == 'ping': return {'version': VERSION, 'time': fmt(dt.datetime.now(TZ))}
    if a == 'login':
        un = str(req.get('username') or '').strip().lower(); pin = str(req.get('pin') or '')
        if FAILS.get(un, 0) >= 5: raise ApiError('RATE_LIMITED', 'Too many attempts – wait 15 minutes.')
        if un not in USERS or USERS[un]['pin_hash'] != h(pin):
            FAILS[un] = FAILS.get(un, 0) + 1; raise ApiError('AUTH_FAILED', 'Username or PIN is not correct.')
        FAILS.pop(un, None)
        tok = secrets.token_hex(24); exp = dt.datetime.now(TZ) + (dt.timedelta(days=7) if req.get('remember') else dt.timedelta(hours=8))
        SESS[h(tok)] = {'user': public(un), 'exp': exp.replace(microsecond=0)}
        return {'token': tok, 'expires_at': fmt(exp), 'user': public(un), 'pin_change_required': False}
    u = user_of(req)
    if a == 'whoami': return {'user': u}
    if a == 'meta': return dict(META, user=u, version=VERSION)
    if a == 'read': return read(req, u)
    if a == 'logout': SESS.pop(h(req['token']), None); return {'signed_out': True}
    if a == 'pin.change':
        x = USERS[u['username']]; old, new = str(req.get('old_pin') or ''), str(req.get('new_pin') or '')
        if x['pin_hash'] != h(old): raise ApiError('AUTH_FAILED', 'Current PIN is not correct.')
        if weak(new): raise ApiError('VALIDATION_FAILED', 'PIN is too easy to guess' if re.match(r'^\d{6,12}$', new) else 'PIN must be 6–12 digits')
        x['pin_hash'] = h(new); return {'changed': True}
    raise ApiError('VALIDATION_FAILED', 'Unknown action ' + str(a))


class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.end_headers()

    def do_POST(self):
        try:
            req = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
            out = {'ok': True, 'data': handle(req)}
        except ApiError as e:
            out = {'ok': False, 'error': {'code': e.code, 'message': str(e)}}
        except Exception as e:                                                   # noqa – report as P3 SERVER_ERROR
            out = {'ok': False, 'error': {'code': 'SERVER_ERROR', 'message': repr(e)[:200]}}
        b = json.dumps(out, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        self.send_response(200); self.cors(); self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers()
        self.wfile.write(b)


if __name__ == '__main__':
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H)
    print('P3 test double on :%d · tables %d · dataset %s' % (PORT, len(TABLES), DS), flush=True)
    srv.serve_forever()
