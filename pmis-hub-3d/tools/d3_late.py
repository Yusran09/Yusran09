"""What is late, counted from the tables alone, without any code of the hub: the check for the Exposure of the 3D page.
late(dir, scope) gives {'sec'|'area'|'blk'|'item': {code: days}} and the number of open and finished places in each list.
usage: python3 -I d3_late.py <folder with the tables> [scope]"""
import csv, sys, pathlib, collections, datetime


def late(folder, scope='ALL'):
    D = pathlib.Path(folder)
    rd = lambda t: [r for p in sorted(D.rglob('*.csv')) if p.stem == t or p.stem.startswith(t + '__') for r in csv.DictReader(open(p, encoding='utf-8-sig'))]
    day = lambda s: datetime.date.fromisoformat(s[:10]).toordinal() if s else None
    mine = lambda c: scope == 'ALL' or c == scope
    snaps = [r for r in rd('dim_snapshot') if r['snapshot_type'] == 'UPDATE']; last = {}
    for r in snaps:
        if r['contract_id'] not in last or r['data_date'] > last[r['contract_id']][0]: last[r['contract_id']] = (r['data_date'], r['snapshot_id'])
    ids = {v[1] for v in last.values()}; dd = max(v[0] for v in last.values()); now = day(dd); up = {r['activity_id']: r for r in rd('fact_schedule_snapshot') if r['snapshot_id'] in ids}; tags = rd('dim_tag'); acts = [a for a in rd('dim_activity') if mine(a['contract_id'])]
    U, own = collections.defaultdict(lambda: [0, 0, 0, 0]), collections.defaultdict(list)          # latest forecast, latest baseline, open activities, budget
    for a in acts:
        s = up.get(a['activity_id'], {}); af = day(s.get('actual_finish')); done = bool(af and af <= now) or float(s.get('pct_complete') or 0) >= 0.9999; f0 = day(a['bl_finish']); ef = af or day(s.get('early_finish')) or f0
        if not a['wp_id']: continue          # milestones carry no work
        for k in (a['area_code'] or a['facility_code'] + '-A00', a['facility_code']): q = U[k]; q[0] = max(q[0], ef or 0); q[1] = max(q[1], f0 or 0); q[2] += not done; q[3] += float(a['budget_usd'] or 0)
        if a['tag_no'] and a['phase_code'] in 'CIH': own[a['tag_no']].append((ef or 0, f0 or 0, done))
    unit = {k: q[0] - q[1] if q[2] else 0 for k, q in U.items() if q[3]}; R = {'sec': {k: d for k, d in unit.items() if len(k) == 3 and any(x.startswith(k + '-') and not x.endswith('-A00') for x in unit)}, 'area': {k: d for k, d in unit.items() if len(k) > 3 and not k.endswith('-A00')}}
    areas = set(R['area']); B = {}
    if scope in ('ALL', 'K1'):
        for l in rd('fact_lift'):
            if l['module_no'] and not l['actual_date'] and l['plan_date']: B['F20-' + l['module_no']] = day(l['plan_date']) - day(l['bl_date'])
        base = {b['block_no']: b for b in rd('dim_block')}; er = next(r['roc_step_id'] for r in rd('dim_roc_step') if r['roc_step_id'].startswith('HULBLK') and 'erect' in ' '.join(r.values()).lower())
        for e in (r for r in rd('fact_block_status') if r['roc_step_id'] == er):
            b = e['block_no']
            if not e['actual_date'] and base[b]['bl_erection_date']: B[b] = day(e['forecast_date']) - day(base[b]['bl_erection_date'])
    R['blk'] = B; P = {}
    po = {p['po_no']: p for p in rd('dim_po')}
    for r in rd('fact_procurement'):
        if r['proc_step'] == 'DELIVERED' and not r['actual_date']: p = po[r['po_no']]; f = day(r['forecast_date']); P[r['po_no']] = max(0, f - day(p['bl_delivery_date'] or r['bl_date'])) or max(0, f - (day(p['ros_date']) or f))
    I = collections.defaultdict(list); [I[r['tag_no']].append(r) for r in rd('fact_installation')]; T = {}
    for t in tags:
        k = t['tag_no']
        if t['area_code'] not in areas: continue
        if t['tag_type'] in ('VALVE', 'INSTRUMENT'):
            if P.get(t['po_no']): T[t['po_no']] = P[t['po_no']]
            continue
        d = 0
        if k in I:
            L = I[k]
            if not all(r['actual_date'] for r in L): d = max(day(r['actual_date'] or r['forecast_date']) for r in L) - max(day(r['bl_date']) for r in L)
        elif own[k] and not all(x[2] for x in own[k]): d = max(x[0] for x in own[k]) - max(x[1] for x in own[k])
        T[k] = d if d > 0 else P.get(t['po_no'], 0)
    R['item'] = T; return {k: {i: d for i, d in v.items() if d > 0} for k, v in R.items()}, {k: len(v) for k, v in R.items()}


if __name__ == '__main__':
    L, n = late(sys.argv[1], *(sys.argv[2:3]))
    for k, v in L.items(): print(k, len(v), 'late of', n[k], '|', ', '.join('%s %d' % x for x in sorted(v.items(), key=lambda x: -x[1])[:12]))
