"""P6 visual-smoke test double = the P5 test double + lenient reads for the P6 tables/columns the P5 fixture lacks.
Unknown table -> 0 rows with the requested columns (the page renders its empty states).
Known table + unknown columns -> values derived from the row (USD->MH at 120 USD/MH, WP dates from activities, ...) or null.
Layout/visual smoke only – the numbers on P6 execution pages are NOT meaningful. DUMMY DATA – test use only.
usage: python3 -I p6_lenient_mockapi.py <port> <pins.json> <dataset>"""
import http.server, importlib.util, os, pathlib, sys
P5 = pathlib.Path(os.environ.get('P6_WORK') or pathlib.Path(__file__).resolve().parents[2]) / 'work' / 'ADH_PMIS_P5' / 'tools' / 'p5_mockapi.py'
spec = importlib.util.spec_from_file_location('p5mock', P5); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
T = m.TABLES
def col(t, c): return T[t]['columns'].index(c)
act = T['dim_activity']; ia, iw, ibs, ibf = col('dim_activity', 'activity_id'), col('dim_activity', 'wp_id'), col('dim_activity', 'bl_start'), col('dim_activity', 'bl_finish')
ACT_WP = {r[ia]: r[iw] for r in act['rows']}
WP_DATES = {}
for r in act['rows']:
    a, b = WP_DATES.get(r[iw], (None, None)); s, f = r[ibs], r[ibf]
    WP_DATES[r[iw]] = (min(x for x in (a, s) if x) if (a or s) else None, max(x for x in (b, f) if x) if (b or f) else None)
EXTRA = {}
def derive(name, cols, row, c):
    g = dict(zip(cols, row))
    if c == 'wp_id' and 'activity_id' in g: return ACT_WP.get(g['activity_id'])
    if c in ('bl_start', 'bl_finish') and 'wp_id' in g: return WP_DATES.get(g['wp_id'], (None, None))[c == 'bl_finish']
    if c == 'headcount_peak' and isinstance(g.get('headcount_avg'), (int, float)): return round(g['headcount_avg'] * 1.15)
    if '_mh' in c or c.startswith('budget_mh'):
        for k in (c.replace('_mh', '_usd'), 'budget_usd', 'earned_usd_cum', 'pv_usd_wk'):
            if isinstance(g.get(k), (int, float)): return round(g[k] / 120.0, 1)
        return 0
    if c in ('is_loe',): return 0
    if c == 'ev_method': return 'PHYS'
    if c == 'weight_maturity': return 'C'
    return None
orig_read = m.read
def read(req, u):
    name = str(req.get('table') or '')
    sel = [c.strip() for c in str(req.get('select') or '').split(',') if c.strip()]
    if name not in T:
        return {'table': name, 'columns': sel, 'rows': [], 'total': 0, 'limit': int(req.get('limit') or 5000), 'offset': int(req.get('offset') or 0), 'next_offset': None}
    t = T[name]; cols = t['columns']; bad = [c for c in sel if c not in cols]
    if not bad: return orig_read(req, u)
    req2 = dict(req, select=','.join([c for c in sel if c in cols] + [c for c in cols if c not in sel]))
    out = orig_read(req2, u); oc = out['columns']
    rows = []
    for r in out['rows']:
        d = dict(zip(oc, r)); rows.append([d[c] if c in d else derive(name, oc, r, c) for c in sel])
    out['columns'], out['rows'] = sel, rows
    return out
m.read = read
srv = http.server.ThreadingHTTPServer(('127.0.0.1', m.PORT), m.H)
print('P6 lenient test double on :%d · tables %d · dataset %s' % (m.PORT, len(T), m.DS), flush=True)
srv.serve_forever()
