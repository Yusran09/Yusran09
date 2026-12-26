"""Late because of what, and what stands on site, counted from the tables alone, without any code of the hub: the check for the colours of Cause, the detailed report and the site model.
cause(dir, scope)  gives {area: {'h': phase that holds it, 'd': days of the area, 'L': {phase: (late items, days of the one that finishes last)}}}; phases e p c i k
onsite(dir, scope) gives the built share by area and in all, blocks, modules, items by state, and the findings by kind {kind: {area: level}}
usage: python3 -I d3_cause.py <folder with the tables> [scope]"""
import csv, sys, pathlib, collections, datetime, functools, re; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from d3_late import late
PH = {'E': 'e', 'P': 'p', 'C': 'c', 'D': 'c', 'I': 'i', 'H': 'i', 'K': 'k'}; day = lambda s: datetime.date.fromisoformat(s[:10]).toordinal() if s else None; num = lambda s: float(s) if s not in (None, '') else 0.0


@functools.lru_cache(None)
def table(folder, t): return [r for p in sorted(pathlib.Path(folder).rglob('*.csv')) if p.stem == t or p.stem.startswith(t + '__') for r in csv.DictReader(open(p, encoding='utf-8-sig'))]


@functools.lru_cache(None)
def base(folder, scope):
    rd = lambda t: table(folder, t); mine = lambda r: scope == 'ALL' or r['contract_id'] == scope; last = {}
    for r in rd('dim_snapshot'):
        if r['snapshot_type'] == 'UPDATE' and (r['contract_id'] not in last or r['data_date'] > last[r['contract_id']][0]): last[r['contract_id']] = (r['data_date'], r['snapshot_id'])
    ids = {v[1] for v in last.values()}; now = day(max(v[0] for v in last.values())); up = {r['activity_id']: r for r in rd('fact_schedule_snapshot') if r['snapshot_id'] in ids}; ev = {}
    for r in rd('fact_progress_weekly'):
        if day(r['week_ending']) <= now and (r['activity_id'] not in ev or r['week_ending'] > ev[r['activity_id']][0]): ev[r['activity_id']] = (r['week_ending'], num(r['earned_usd_cum']))
    A = []
    for a in rd('dim_activity'):
        if not mine(a) or not a['wp_id']: continue
        s = up.get(a['activity_id'], {}); b = num(a['budget_usd']); q = min(1, max(0, ev.get(a['activity_id'], (0, 0))[1] / b)) if b else 0; af = day(s.get('actual_finish')); done = bool(af and af <= now) or q >= .9999
        A.append(dict(id=a['activity_id'], u=a['area_code'] or a['facility_code'] + '-A00', f=a['facility_code'], ph=PH.get(a['phase_code']), pc=a['phase_code'], w=b, q=1 if done else q, done=done, s0=day(a['bl_start']), f0=day(a['bl_finish']), ef=af or day(s.get('early_finish')) or day(a['bl_finish']), tag=a['tag_no'], po=a['po_no']))
    PO, step = {}, {r['po_no']: r for r in rd('fact_procurement') if r['proc_step'] == 'DELIVERED'}
    for p in rd('dim_po'):
        s = step.get(p['po_no'])
        if mine(p) and s: PO[p['po_no']] = dict(done=bool(s['actual_date']), fc=day(s['actual_date'] or s['forecast_date'] or p['bl_delivery_date']), bl=day(p['bl_delivery_date'] or s['bl_date']), ros=day(p['ros_date']), wp=p['wp_id'])
    return now, A, PO, {t['tag_no']: t for t in rd('dim_tag') if mine(t)}


def cause(folder, scope='ALL'):
    now, A, PO, tags = base(folder, scope); rd = lambda t: table(folder, t); W = collections.defaultdict(lambda: collections.defaultdict(dict)); wp = {w['wp_id']: w for w in rd('dim_wp')}; D = late(folder, scope)[0]['area']; put = lambda u, p, i, fc, bl: fc > bl and W[u][p].__setitem__(i, (fc, fc - bl))
    for a in A:
        if a['ph'] and not a['done']: put(a['u'], a['ph'], a['id'], a['ef'], a['f0'])
    at = collections.defaultdict(set); [at[t['po_no']].add(t['area_code']) for t in tags.values() if t['po_no']]; [at[a['po']].add(a['u']) for a in A if a['po']]
    for k, p in PO.items():
        if not p['done']:
            for u in at[k] or {wp[p['wp']]['facility_code']}: put(u, 'p', k, p['fc'], p['bl'] if p['fc'] > p['bl'] else p['ros'] or p['fc'])
    if scope in ('ALL', 'K1'):
        er = next(r['roc_step_id'] for r in rd('dim_roc_step') if r['roc_step_id'].startswith('HULBLK') and 'erect' in ' '.join(r.values()).lower()); B = {b['block_no']: b for b in rd('dim_block')}
        for r in rd('fact_block_status'):
            if r['roc_step_id'] == er and not r['actual_date']: b = B[r['block_no']]; put(b['area_code'], 'c', b['block_no'], day(r['forecast_date']), day(b['bl_erection_date']))
        for l in rd('fact_lift'):
            if l['module_no'] and not l['actual_date'] and l['plan_date']: put('F20-' + l['module_no'], 'i', l['lift_id'], day(l['plan_date']), day(l['bl_date']))
    step = {}
    for r in rd('fact_eng_deliverable'):
        if r['eng_step'] == 'IFC': step[r['doc_no']] = r
    act = {a['id']: a for a in A}
    for d in rd('dim_doc'):
        s = step.get(d['doc_no'])
        if s and not s['actual_date'] and (scope == 'ALL' or d['contract_id'] == scope): put(act[d['activity_id']]['u'] if d['activity_id'] in act else d['facility_code'], 'e', d['doc_no'], day(s['forecast_date']), day(s['bl_date']))
    R, known = {}, {a['area_code'] for a in rd('dim_area')}
    for u in sorted(u for u in {a['u'] for a in A} & known if not u.endswith('-A00')):
        L = {p: (len(q), max(q.values())[1], max(q.values())[0]) for p, q in W[u].items() if q}; first = sorted((p for p in L if p in 'ep'), key=lambda p: -L[p][2]) or [p for p in 'cik' if p in L]
        R[u] = dict(h=first[0] if first and D.get(u, 0) > 0 else '', d=D.get(u, 0), L={p: v[:2] for p, v in L.items()})
    return R


def onsite(folder, scope='ALL'):
    now, A, PO, tags = base(folder, scope); rd = lambda t: table(folder, t); lev = lambda d: 3 if d > 30 else 2 if d > 14 else 1; F = collections.defaultdict(dict); most = lambda ty, u, s: F[ty].__setitem__(u, max(F[ty].get(u, 0), s)); vessel = scope in ('ALL', 'K1')
    plan = lambda a: 0 if a['s0'] is None else min(1, max(0, (now - a['s0'] + 1) / (a['f0'] - a['s0'] + 1))); part = lambda L, f: sum((a['w'] or 1) * f(a) for a in L) / sum(a['w'] or 1 for a in L) if L else None; C = [a for a in A if a['pc'] in 'CIH' and not a['u'].endswith('-A00')]
    by = collections.defaultdict(list); [by[a['u']].append(a) for a in C]; dr = [a for a in A if a['pc'] == 'D' and not a['u'].endswith('-A00')]; wells = {a['u'] for a in dr} - set(by); [by[a['u']].append(a) for a in dr if a['u'] in wells]; C = C or dr; work = {a['u'] for a in A}; own = collections.defaultdict(list); [own[a['tag']].append(a) for a in C if a['tag']]; S = {u: (part(L, lambda a: a['q']), part(L, plan)) for u, L in by.items()}; R = dict(all=(part(C, lambda a: a['q']), part(C, plan)), area=S)
    for u, (a, p) in S.items(): (p - a) * 100 >= 5 and most('drl' if u in wells else 'gap', u, 3 if (p - a) * 100 >= 10 else 2)
    if vessel:
        er = next(r['roc_step_id'] for r in rd('dim_roc_step') if r['roc_step_id'].startswith('HULBLK') and 'erect' in ' '.join(r.values()).lower()); B = {b['block_no']: b for b in rd('dim_block')}; E = [r for r in rd('fact_block_status') if r['roc_step_id'] == er]; R['blk'] = (sum(1 for r in E if r['actual_date']), len(E), sum(1 for b in B.values() if day(b['bl_erection_date']) <= now))
        for r in E:
            b = B[r['block_no']]; bl, fc = day(b['bl_erection_date']), day(r['forecast_date'])
            if not r['actual_date'] and (fc > bl or bl <= now): most('blk', b['area_code'], lev(max(fc - bl, now - bl)))
        L = [l for l in rd('fact_lift') if l['module_no']]; R['mod'] = (sum(1 for l in L if l['actual_date']), len(L), sum(1 for l in L if day(l['bl_date']) <= now))
        for l in L:
            d = max(day(l['plan_date']) - day(l['bl_date']), now - day(l['bl_date']) if day(l['bl_date']) <= now else 0)
            if not l['actual_date'] and d > 0: most('lift', 'F20-' + l['module_no'], lev(d))
    I = collections.defaultdict(list); [I[r['tag_no']].append(r) for r in rd('fact_installation')]; sea = ('ML', 'RSR', 'UMB', 'FL', 'MF', 'XT', 'TREE', 'WEL', 'TRT'); N = collections.Counter(); M = collections.defaultdict(lambda: [0, 0]); known = {t['tag_type'] for k, t in tags.items() if t['po_no'] or I.get(k) or own.get(k)}; cov = {f for f, k in (('F10', 'blk'), ('F20', 'mod')) if R.get(k, (0, 0))[1]}
    for t in tags.values():
        k, ty, u = t['tag_no'], t['tag_type'], t['area_code']
        if ty in ('VALVE', 'INSTRUMENT') or u not in work: continue
        q = part(own[k], lambda a: a['q']) if own[k] else None; p = PO.get(t['po_no']); here = p['done'] if p else None
        if ty in sea and ty not in known: continue          # nothing in the tables says whether it is installed
        if ty in sea:
            cov.add(u[:3])
            L = I.get(k); M[ty][1] += 1; M[ty][0] += all(r['actual_date'] for r in L) if L else (q or 0) >= .999
            if L and not all(r['actual_date'] for r in L): d = max(day(r['actual_date'] or r['forecast_date']) for r in L) - max(day(r['bl_date']) for r in L); d > 0 and most('mar', u, lev(d))
            continue
        s = 'no' if here is False else 'on' if (q or 0) >= .999 else 'in' if q else 'lay' if here else 'no'; N[s] += 1; here is False and q and most('odd', u, 2)
        if s == 'lay' and own[k] and min(a['s0'] for a in own[k]) <= now: most('wait', u, lev(now - min(a['s0'] for a in own[k])))
    R['item'] = dict(N); R['sea'] = {k: tuple(v) for k, v in M.items()}; sec = {u[:3] for u in S}; R['sec'] = {} if len(sec) < 2 else {f: (part(L, lambda a: a['q']), part(L, plan)) for f in sorted(sec - cov) for L in [[a for u, q in by.items() if u[:3] == f and u in S for a in q]]}; L = [a for u, q in by.items() if u[:3] in R['sec'] for a in q]; R['rest'] = (part(L, lambda a: a['q']), part(L, plan)); R['ord'] = sorted(k for k, p in PO.items() if not p['done'] and p['ros'] and p['fc'] > p['ros'])
    pu = collections.defaultdict(list); [pu[tags[r['tag_no']]['area_code']].append(r) for r in rd('fact_punch') if r['tag_no'] in tags and not r['cleared_date'] and r['target_date'] and day(r['target_date']) < now]
    for u, L in pu.items(): u in work and most('pun', u, 3 if any(r['punch_cat'] == 'A' for r in L) else 2)
    if vessel or scope != 'ALL':
        W = sorted({day(r['week_ending']) for r in rd('fact_ndt') if day(r['week_ending']) <= now})[-4:]; nd = collections.defaultdict(lambda: [0, 0])
        for r in rd('fact_ndt'):
            if day(r['week_ending']) in W: nd[r['area_code']][0] += num(r['welds_tested']); nd[r['area_code']][1] += num(r['welds_rejected'])
        for u, (t, r) in nd.items(): t and r / t > .02 and u in work and most('ndt', u, 3 if r / t > .05 else 2)
    R['find'] = {k: dict(v) for k, v in F.items()}; return R


if __name__ == '__main__':
    R = cause(sys.argv[1], *sys.argv[2:3]); H = collections.Counter(r['h'] or 'none' for r in R.values()); print('held by', dict(H)); [print(u, r['h'], r['d'], r['L']) for u, r in list(R.items())]
    S = onsite(sys.argv[1], *sys.argv[2:3]); print({k: v for k, v in S.items() if k not in ('area', 'find')}); [print(k, len(v), v) for k, v in S['find'].items()]
