"""Test data with schedule logic: the data set of d3_testdata.py plus what the recovery simulation and the comparison of two updates need.
  dim_activity_rel   relations: work of a module -> load-out -> barge -> lift-in, lifts one after another, integration, commissioning, tow, hook-up, start-up, first gas
                     (the network p8_testdata.py calculates its dates with, but does not write), and in every module without own work fronts a chain of its open work
  the update before  a complete schedule update of K1 one month earlier (the older ones hold milestones only)
Every date of the current update equals its logic or is a planned date after it, so the forward pass of the recovery engine gives the same dates again (checked with d3_logic.js).
usage: python3 -I d3_testlogic.py <data set in> <data set out>"""
import csv, datetime as dt, pathlib, random, re, shutil, sys
A, B = map(pathlib.Path, sys.argv[1:3]); R = random.Random(20); DD = dt.date(2026, 11, 20)
if B.exists(): shutil.rmtree(B)          # only ever written by this tool
shutil.copytree(A, B); root = next(B.rglob('dim_activity.csv')).parent.parent


def rd(n):
    p = root / n; L = list(csv.DictReader(open(p, encoding='utf-8-sig'))); return (list(L[0].keys()) if L else []), L


def wr(n, cols, L):
    with open(root / n, 'w', newline='', encoding='utf-8') as f: w = csv.DictWriter(f, cols, extrasaction='ignore', restval=''); w.writeheader(); w.writerows(L)


D = lambda s: dt.date.fromisoformat(s[:10]); T = lambda d: d.isoformat()
_, cd = rd('MASTER/dim_calendar_day.csv'); CAL = {}
for r in cd:
    if r['is_workday'].upper() == 'TRUE': CAL.setdefault(r['calendar_id'], []).append(D(r['date_key']))
for v in CAL.values(): v.sort()
Y = CAL['CAL-YARD']; IX = {d: i for i, d in enumerate(Y)}
def on(d):                               # first workday on or after d
    while d not in IX: d += dt.timedelta(days=1)
    return d
def before(d):                           # last workday before d
    d -= dt.timedelta(days=1)
    while d not in IX: d -= dt.timedelta(days=1)
    return d

ac, acts = rd('SCHEDULE/dim_activity.csv'); sc, snap = rd('SCHEDULE/fact_schedule_snapshot__UP2026_11.csv'); by = {a['activity_id']: a for a in acts}; sn = {s['activity_id']: s for s in snap}
REL, seen = [], set()
def rel(p, s, t='FS'):
    if p in by and s in by and (p, s) not in seen: seen.add((p, s)); REL.append(dict(pred_activity_id=p, succ_activity_id=s, rel_type=t, lag_wd=0, contract_id=by[s]['contract_id']))

# ---------------------------------------------------------------- the module of an activity of the chain is the one in its number
wc, wps = rd('MASTER/dim_wp.csv'); mod = lambda i: re.match(r'K1-F20-C-[A-Z]+-(M\d\d)-|F20-STR-(M\d\d)-\d{4}$', i)
for a in acts:
    m = mod(a['activity_id'])
    if m: a['area_code'] = 'F20-' + (m.group(1) or m.group(2)); a['module_no'] = a['area_code'][4:]
for w in wps:
    m = re.match(r'WP-C-F20-(PIP|ELE|INS|CTG)-(0[3489])$', w['wp_id'])
    if m: w['area_code'] = 'F20-M' + m.group(2)
wr('MASTER/dim_wp.csv', wc, wps)

# ---------------------------------------------------------------- the chain
parts = {}
for i in by:
    m = re.match(r'(K1-F20-[CH]-[A-Z]+-(?:M\d\d|\d\d))-(\d\d)$', i)
    if m: parts.setdefault(m.group(1), []).append(i)
for L in parts.values():
    L.sort()
    for p, s in zip(L, L[1:]): rel(p, s)
last = {k: L[-1] for k, L in parts.items()}; ORDER = ['M01', 'M02', 'M05', 'M06', 'M09', 'M03', 'M04', 'M07', 'M08', 'M10', 'M11', 'M12']
for m in ('03', '04', '08'): rel('K1-F20-P-INS-PO21', 'K1-F20-C-INS-M%s-02' % m); rel('F20-STR-M%s-1100' % m, 'K1-F20-C-PIP-M%s-HCO' % m)
for i, m in enumerate(ORDER):
    lo, tr, li = ('F20-STR-%s-%s' % (m, x) for x in ('6000', '6010', '1100')); rel(lo, tr); rel(tr, li); rel(li, 'ACT-MS-K1-09')
    for d in ('PIP', 'ELE', 'INS', 'CTG'): rel(last.get('K1-F20-C-%s-%s' % (d, m), ''), lo)
    if i: rel('F20-STR-%s-1100' % ORDER[i - 1], li)
rel('K1-F20-P-COMP-DEL', 'ACT-MS-K1-05'); rel('F20-STR-M01-1100', 'ACT-MS-K1-08')
for d in ('PIP', 'ELE', 'INS', 'SAF'): rel('ACT-MS-K1-09', 'K1-F20-C-%s-21-01' % d); rel(last['K1-F20-C-%s-21' % d], 'ACT-MS-K1-11')
for m in ('03', '04', '08'): rel('K1-F20-C-PIP-M%s-HCO' % m, 'ACT-MS-K1-11')
rel('ACT-MS-K1-11', 'K1-F20-H-COM-01-01'); rel('K1-F20-P-COM-PO14', 'K1-F20-H-COM-01-01'); rel(last['K1-F20-H-COM-01'], 'K1-F20-H-COM-02-01'); rel(last['K1-F20-H-COM-02'], 'ACT-MS-K1-13')
tail = ['ACT-MS-K1-13', 'K1-F20-I-MAR-TOW', 'K1-F20-H-HUC-0001', 'K1-F20-H-HUC-0002', 'K1-F20-H-HUC-0003', 'ACT-MS-K1-16', 'K1-F20-H-OFC-0001', 'K1-F20-H-OFC-0002', 'ACT-MS-K1-17', 'K1-F20-H-SU-0001', 'ACT-MS-K1-18']
for p, s in zip(tail, tail[1:]): rel(p, s)

# ---------------------------------------------------------------- open work without a calendar: the yard calendar, dates on workdays
for a in acts:
    s = sn.get(a['activity_id'])
    if not s or a['calendar_id'] or s['actual_finish'] or a['activity_type'] != 'TASK': continue
    a['calendar_id'] = 'CAL-YARD'; ef = max(on(D(s['early_finish'])), on(DD + dt.timedelta(days=1)))
    if s['actual_start']: s['early_start'] = s['actual_start']
    else: es = on(max(D(s['early_start']), DD + dt.timedelta(days=1))); s['early_start'] = T(es); ef = max(ef, es)
    s['early_finish'] = T(ef)

# ---------------------------------------------------------------- the last work of every module leads to its load-out
moved = 0
for m in ORDER:
    lo = 'F20-STR-%s-6000' % m; end = before(D(sn[lo]['early_start'])); own = 'K1-F20-C-PIP-%s' % m in last
    L = [a for a in acts if a['area_code'] == 'F20-' + m and a['phase_code'] == 'C' and a['calendar_id'] and not a['tag_no'] and re.match(r'K1-F20-C-[A-Z]+-\d{4}$', a['activity_id']) and not sn[a['activity_id']]['actual_start']]
    top = max((D(a['bl_finish']) for a in L), default=DD); L = sorted((a for a in L if D(a['bl_finish']) < top), key=lambda a: a['bl_start'])[:3 if own else 5]
    if own: end = Y[IX[end] - 14]          # beside the work fronts, with some float
    nxt = lo
    for a in reversed(L):
        s = sn[a['activity_id']]; n = max(12, min(34, IX[on(D(s['early_finish']))] - IX[on(D(s['early_start']))] + 1)); st = IX[end] - n + 1
        if Y[max(0, st)] <= DD + dt.timedelta(days=6): break
        s['early_start'], s['early_finish'] = T(Y[st]), T(end); a['activity_name'] = a['activity_name']; rel(a['activity_id'], nxt); nxt = a['activity_id']; end = before(Y[st]); moved += 1
    if nxt != lo:                         # work that is going on now comes first
        for a in [a for a in acts if a['area_code'] == 'F20-' + m and a['phase_code'] == 'C' and a['calendar_id'] and not a['tag_no'] and sn[a['activity_id']]['actual_start'] and not sn[a['activity_id']]['actual_finish'] and re.match(r'K1-F20-C-[A-Z]+-\d{4}$', a['activity_id']) and D(sn[a['activity_id']]['early_finish']) <= end][:2]: rel(a['activity_id'], nxt)
# float of the whole chain and what stands beside it is only told by the simulation; the flags of the update stay as they are
wr('SCHEDULE/dim_activity.csv', ac, acts); wr('SCHEDULE/fact_schedule_snapshot__UP2026_11.csv', sc, snap); wr('SCHEDULE/dim_activity_rel.csv', ['pred_activity_id', 'succ_activity_id', 'rel_type', 'lag_wd', 'contract_id'], REL)

# ---------------------------------------------------------------- the project's first gas is the first gas of K1; the update of October holds all activities of K1
k0 = sn.get('ACT-MS-K0-02')
if k0: k0['early_start'] = k0['early_finish'] = sn['ACT-MS-K1-18']['early_finish']; k0['is_critical'] = 'TRUE'; wr('SCHEDULE/fact_schedule_snapshot__UP2026_11.csv', sc, snap)
hc, hist = rd('SCHEDULE/fact_schedule_snapshot__HIST.csv'); old = {s['activity_id'] for s in hist if s['snapshot_id'] == 'K1-UP2026_10'}; add = []; D1 = dt.date(2026, 10, 30)
bias = {}
for s in snap:
    a = by.get(s['activity_id'])
    if s['contract_id'] != 'K1' or s['activity_id'] in old or not a: continue
    b = bias.setdefault(a['area_code'], R.choice([-9, -4, 0, 0, 5, 8, 12, 18])); q = dict(s, snapshot_id='K1-UP2026_10'); af, st = s['actual_finish'], s['actual_start']
    if st and D(st) > D1: q['actual_start'] = ''; q['early_start'] = st
    if af and D(af) > D1: q['actual_finish'] = ''; q['early_finish'] = af
    elif not af: e = D(s['early_finish']) - dt.timedelta(days=b + R.randint(-2, 2)); q['early_finish'] = T(max(e, D1 + dt.timedelta(days=3))); q['early_start'] = T(D(s['early_start']) - dt.timedelta(days=b)) if s['early_start'] and not st else s['early_start']
    add.append(q)
wr('SCHEDULE/fact_schedule_snapshot__HIST.csv', hc, hist + add)
print('relations %d, open work of the modules tied to its load-out %d, activities in the update of October %d' % (len(REL), moved, len(add)))
