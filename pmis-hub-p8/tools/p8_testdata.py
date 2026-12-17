"""P8 test data: adds the tables and columns the Recovery plan page reads to the P7 test data set.
It builds a small, logic-linked K1 topsides network with the IDs the recovery engine expects (fronts WP-C-F20-<DISC>-<MM>,
lift-in F20-STR-<MM>-1100, yard commissioning, offshore hook-up, key milestones) and a snapshot computed with the same
calendar rules as the engine, so the base run reproduces the snapshot. Numbers are plausible, not the project's.
TEST DATA ONLY – never shipped.
usage: python3 -I p8_testdata.py <P7 test data set> <out folder> <recovery seed folder>"""
import bisect, csv, datetime as dt, pathlib, shutil, sys

SRC, OUT, SEED = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
if OUT.exists(): shutil.rmtree(OUT)
shutil.copytree(SRC, OUT)
D = lambda s: dt.date.fromisoformat(s)
S = lambda d: d.isoformat()
DD = D('2026-11-20')


def rd(t):
    with open(OUT / t, newline='', encoding='utf-8') as f:
        r = csv.reader(f); cols = next(r); return cols, [dict(zip(cols, x)) for x in r]


def wr(t, cols, rows):
    with open(OUT / t, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(cols); [w.writerow([('' if x.get(c) is None else x.get(c)) for c in cols]) for x in rows]


# ---------------------------------------------------------------- calendars (same rules as the engine's Cal)
HOL = {D(x) for x in ('2026-12-25', '2027-01-01', '2027-03-29', '2027-12-25', '2028-01-01', '2028-12-25', '2029-01-01')}
CALS = {'CAL-YARD': ('Yard 6-day week (TSY)', 6, 1, 10), 'CAL-OFF': ('Offshore 7-day week', 7, 2, 12), 'CAL-ENG': ('Office 5-day week', 5, 1, 8)}
DAYS = {}
d0, d1 = D('2026-01-01'), D('2030-12-31')
for cid, (_, dpw, _, _) in CALS.items():
    x, L = d0, []
    while x <= d1:
        if (dpw == 7) or (x.weekday() < dpw and x not in HOL): L.append(x)
        x += dt.timedelta(days=1)
    DAYS[cid] = L


class Cal:
    def __init__(self, cid): self.D = DAYS[cid]
    def next(self, d): i = bisect.bisect_right(self.D, d); return self.D[i]                 # first workday > d
    def on_after(self, d): i = bisect.bisect_left(self.D, d); return self.D[i]              # first workday >= d
    def add(self, d, k): return self.D[bisect.bisect_left(self.D, d) + k]                  # k-th workday after workday d
    def count(self, a, b): return max(0, bisect.bisect_right(self.D, b) - bisect.bisect_right(self.D, a))


C = {k: Cal(k) for k in CALS}

# ---------------------------------------------------------------- norms
NORMS = {  # disc: norm_id, uom, MH per uom, crew_id, crew size, h/day, leads per crew
    'PIP': ('NRM-PIP-001', 'dia-in', 3.2, 'CRW-PIP-01', 10, 10, 2), 'ELE': ('NRM-ELE-001', 'm', 0.45, 'CRW-ELE-01', 6, 10, 1),
    'INS': ('NRM-INS-001', 'm2', 1.6, 'CRW-INS-01', 6, 10, 1), 'CTG': ('NRM-CTG-001', 'm2', 0.9, 'CRW-CTG-01', 5, 10, 1),
    'SAF': ('NRM-SAF-001', 'item', 6.0, 'CRW-SAF-01', 4, 10, 1), 'COM': ('NRM-COM-001', 'ITR', 14.0, 'CRW-COM-01', 4, 10, 1)}
NAMES = {'PIP': 'Piping spools – erect, weld and test', 'ELE': 'E&I cable pulling and termination', 'INS': 'Insulation and cladding',
         'CTG': 'Coating and touch-up', 'SAF': 'Safety equipment install', 'COM': 'Yard commissioning (ITR)'}

# ---------------------------------------------------------------- fronts: (disc, module, crews on site, PI 4 weeks, remaining qty, started weeks ago)
FR = [('PIP', '03', 19.5, 0.62, 61103, 30), ('PIP', '04', 16, 0.66, 58000, 28), ('PIP', '08', 12, 0.71, 41000, 24),
      ('ELE', '03', 8, 0.92, 60000, 20), ('ELE', '04', 7, 0.78, 72000, 20), ('ELE', '08', 5, 0.58, 64000, 18),
      ('INS', '03', 6, 0.95, 9000, 12), ('INS', '04', 4, 0.74, 12000, 12), ('INS', '08', 4, 0.81, 10500, 10),
      ('CTG', '03', 5, 0.97, 8000, 14), ('CTG', '04', 5, 0.96, 8400, 14), ('CTG', '08', 5, 0.98, 7600, 12),
      ('PIP', '09', 14, 0.90, 30000, 22), ('ELE', '09', 6, 0.88, 35000, 16), ('CTG', '09', 5, 0.97, 6000, 10)]
LATER = [('PIP', '21', 12000, 70), ('ELE', '21', 20000, 60), ('INS', '21', 3000, 45), ('SAF', '21', 400, 40), ('COM', '01', 1800, 95), ('COM', '02', 1600, 85)]
LIFT_ORDER = ['M01', 'M02', 'M05', 'M06', 'M09', 'M03', 'M04', 'M07', 'M08', 'M10', 'M11', 'M12']
HOLD = {m: D('2027-01-08') + dt.timedelta(days=21 * i) for i, m in enumerate(LIFT_ORDER)}     # planned load-out of modules without fronts

A, REL, PROD = [], [], []          # activities, relations, productivity rows
def act(aid, name, wp, ph, area, disc, typ, cal, dur, mod='', qty=0.0, uom='', norm='', po='', ms='', st='N', as_=None, af=None, rem=None):
    A.append(dict(activity_id=aid, activity_name=name, wp_id=wp, contract_id='K1', phase_code=ph, facility_code='F20', area_code=area, disc_code=disc,
                  module_no=mod, activity_type=typ, calendar_id=cal, budget_qty=round(qty, 1) if qty else '', budget_mh=round(qty * NORMS[disc][2]) if qty and disc in NORMS else '',
                  uom=uom, norm_id=norm, po_no=po, milestone_id=ms, _dur=dur, _st=st, _as=as_, _af=af, _rem=rem))
    return aid
def rel(p, s): REL.append((p, s))
def friday(d): return d - dt.timedelta(days=(d.weekday() - 4) % 7)

WPS, last_of = {}, {}
for disc, mm, crews, pi4, R, wk in FR:
    nid, uom, u, crew, cs, hpd, lead = NORMS[disc]
    wp = 'WP-C-F20-%s-%s' % (disc, mm); area = 'F20-M' + mm
    actual_wk = crews * cs * hpd * 6; qty_wk = actual_wk * pi4 / u
    rem_wd = max(12, round(R / qty_wk * 6))
    start = friday(DD) - dt.timedelta(weeks=wk) + dt.timedelta(days=3)
    # productivity: PI eases from 1.0 to the current 4-week PI; the last 4 weeks sit at it
    ecum = acum = 0.0; hist = []
    for i in range(wk, 0, -1):
        we = friday(DD) - dt.timedelta(weeks=i - 1); k = i - 1
        pi = pi4 if k < 4 else min(1.02, pi4 + (1.0 - pi4) * min(1.0, (k - 3) / 10.0))
        a = actual_wk * (0.55 + 0.45 * min(1.0, (wk - k) / 6.0)); e = a * pi
        ecum += e; acum += a; hist.append([we, e, a, ecum, acum])
    done = ecum / u; basis = done + R
    for j, (we, e, a, ec, ac) in enumerate(hist):
        l4 = hist[max(0, j - 3):j + 1]; e4 = sum(x[1] for x in l4); a4 = sum(x[2] for x in l4)
        PROD.append(dict(week_ending=S(we), contract_id='K1', wp_id=wp, earned_mh_wk=round(e), actual_mh_wk=round(a), earned_mh_cum=round(ec), actual_mh_cum=round(ac),
                         earned_mh_4wk=round(e4), actual_mh_4wk=round(a4), pi_4wk=round(e4 / a4, 4), pi_cum=round(ec / ac, 4), remaining_qty=round(basis - ec / u, 1)))
    WPS[wp] = dict(wp_id=wp, wp_name='%s – M%s' % (NAMES[disc], mm), contract_id='K1', phase_code='C', facility_code='F20', disc_code=disc, area_code=area,
                   subcon_id='SC02', budget_usd=round(basis * u * 82), ca_id='CA-K1-F20-C', calendar_id='CAL-YARD', location_code='LOC-TSY', norm_id=nid, basis_qty=round(basis), basis_uom=uom)
    parts = [0.34, 0.24, 0.22, 0.20]; prev = None
    for t, sh in enumerate(parts, 1):
        aid = 'K1-F20-C-%s-M%s-%02d' % (disc, mm, t); dur = max(3, round(rem_wd * sh))
        q = R * sh + (done if t == 1 else 0)
        act(aid, '%s – M%s (part %d)' % (NAMES[disc], mm, t), wp, 'C', area, disc, 'TASK', 'CAL-YARD', dur, 'M' + mm, q, uom, nid,
            st='P' if t == 1 else 'N', as_=start if t == 1 else None)
        if prev: rel(prev, aid)
        prev = aid
    last_of[wp] = prev
    if disc == 'PIP' and mm in ('03', '04', '08'):
        act('K1-F20-C-PIP-M%s-HCO' % mm, 'Piping carry-over on hull – M%s' % mm, wp, 'C', area, disc, 'TASK', 'CAL-YARD', 10, 'M' + mm, 900, uom, nid)

# procurement gates
act('K1-F20-P-INS-PO21', 'Insulation material delivery (K1-PO-0021)', 'WP-P-F20-INS-01', 'P', 'F20', 'INS', 'TASK', 'CAL-ENG', 30, po='K1-PO-0021', st='P', as_=D('2026-10-05'))
for mm in ('03', '04', '08'): rel('K1-F20-P-INS-PO21', 'K1-F20-C-INS-M%s-02' % mm)
act('K1-F20-P-COM-PO14', 'Commissioning spares delivery (K1-PO-0014)', 'WP-P-F20-MEC-01', 'P', 'F20', 'MEC', 'TASK', 'CAL-ENG', 260, po='K1-PO-0014', st='P', as_=D('2026-09-07'))
act('K1-F20-P-COMP-DEL', 'Compression packages delivered to yard', 'WP-P-F20-MEC-01', 'P', 'F20', 'MEC', 'TASK', 'CAL-ENG', 25, st='P', as_=D('2026-10-12'))

# lift chain: load-out → barge transport → lift-in, lifts in sequence
prev_lift = None
for m in LIFT_ORDER:
    mm = m[1:]
    lo = act('F20-STR-%s-6000' % m, 'Load-out %s' % m, 'WP-I-F20-MAR-01', 'I', 'F20-' + m, 'STR', 'TASK', 'CAL-YARD', 2, 'F20-' + m)
    tr = act('F20-STR-%s-6010' % m, 'Barge transport %s to hull' % m, 'WP-I-F20-MAR-01', 'I', 'F20-' + m, 'STR', 'TASK', 'CAL-YARD', 3, 'F20-' + m)
    li = act('F20-STR-%s-1100' % m, 'Lift-in %s' % m, 'WP-I-F20-MAR-01', 'I', 'F20-' + m, 'STR', 'TASK', 'CAL-YARD', 1, 'F20-' + m)
    rel(lo, tr); rel(tr, li)
    for disc in ('PIP', 'ELE', 'INS', 'CTG'):
        w = 'WP-C-F20-%s-%s' % (disc, mm)
        if w in last_of: rel(last_of[w], lo)
    if prev_lift: rel(prev_lift, li)
    prev_lift = li
    for mm2 in ('03', '04', '08'):
        if m == 'M' + mm2: rel(li, 'K1-F20-C-PIP-M%s-HCO' % mm2)

MS = {}
def msa(mid, name, cal, preds):
    aid = 'ACT-' + mid; MS[mid] = aid
    act(aid, name, 'WP-M-F20-MS', 'M', 'F20', 'PMT', 'FINISH_MS', cal, 0, ms=mid)
    for p in preds: rel(p, aid)
    return aid
msa('MS-K1-05', 'Compression packages delivered to yard', 'CAL-YARD', ['K1-F20-P-COMP-DEL'])
msa('MS-K1-08', 'First module lift-in', 'CAL-YARD', ['F20-STR-%s-1100' % LIFT_ORDER[0]])
msa('MS-K1-09', 'Last module lift-in', 'CAL-YARD', ['F20-STR-%s-1100' % m for m in LIFT_ORDER])
for disc, mm, R, wd in LATER:
    nid, uom, u, crew, cs, hpd, lead = NORMS[disc]; ph = 'H' if disc == 'COM' else 'C'
    wp = 'WP-%s-F20-%s-%s' % (ph, disc, mm)
    WPS[wp] = dict(wp_id=wp, wp_name='%s – %s' % (NAMES[disc], 'integration' if mm == '21' else 'stream ' + mm), contract_id='K1', phase_code=ph, facility_code='F20', disc_code=disc,
                   area_code='F20-INT' if mm == '21' else 'F20-COM', subcon_id='SC02' if ph == 'C' else 'SC03', budget_usd=round(R * u * 82), ca_id='CA-K1-F20-' + ph,
                   calendar_id='CAL-YARD', location_code='LOC-TSY', norm_id=nid, basis_qty=R, basis_uom=uom)
    prev = None
    for t, sh in enumerate((0.4, 0.35, 0.25) if ph == 'C' else (0.3, 0.25, 0.25, 0.2), 1):
        aid = 'K1-F20-%s-%s-%s-%02d' % (ph, disc, mm, t)
        act(aid, '%s – %s (part %d)' % (NAMES[disc], 'integration' if mm == '21' else 'stream ' + mm, t), wp, ph, WPS[wp]['area_code'], disc, 'TASK', 'CAL-YARD', max(3, round(wd * sh)), '', R * sh, uom, nid)
        if prev: rel(prev, aid)
        elif mm == '21': rel(MS['MS-K1-09'], aid)
        prev = aid
    last_of[wp] = prev
msa('MS-K1-11', 'Mechanical Completion at yard', 'CAL-YARD', [last_of['WP-C-F20-%s-21' % d] for d in ('PIP', 'ELE', 'INS', 'SAF')] + ['K1-F20-C-PIP-M%s-HCO' % x for x in ('03', '04', '08')])
rel(MS['MS-K1-11'], 'K1-F20-H-COM-01-01'); rel('K1-F20-P-COM-PO14', 'K1-F20-H-COM-01-01'); rel(last_of['WP-H-F20-COM-01'], 'K1-F20-H-COM-02-01')
msa('MS-K1-13', 'Sail-away (Section 2)', 'CAL-YARD', [last_of['WP-H-F20-COM-02']])
tow = act('K1-F20-I-MAR-TOW', 'Tow to location and mooring hook-up', 'WP-I-F20-MAR-02', 'I', 'F20', 'MAR', 'TASK', 'CAL-OFF', 28); rel(MS['MS-K1-13'], tow)
prev = tow
for i in range(1, 4):
    h = act('K1-F20-H-HUC-%04d' % i, 'Offshore hook-up %d' % i, 'WP-K-F20-COM-01', 'H', 'F20', 'COM', 'TASK', 'CAL-OFF', 24); rel(prev, h); prev = h
msa('MS-K1-16', 'Offshore hook-up complete (risers tied-in)', 'CAL-OFF', [prev]); prev = MS['MS-K1-16']
for i in range(1, 3):
    o = act('K1-F20-H-OFC-%04d' % i, 'Offshore commissioning %d' % i, 'WP-K-F20-COM-02', 'H', 'F20', 'COM', 'TASK', 'CAL-OFF', 30); rel(prev, o); prev = o
msa('MS-K1-17', 'Ready for Start-Up (RFSU)', 'CAL-OFF', [prev])
su = act('K1-F20-H-SU-0001', 'Start-up and performance test', 'WP-K-F20-COM-03', 'H', 'F20', 'COM', 'TASK', 'CAL-OFF', 21); rel(MS['MS-K1-17'], su)
msa('MS-K1-18', 'First gas & Works Taking-Over (Section 3)', 'CAL-OFF', [su])

# ---------------------------------------------------------------- forward pass with the engine's rules → snapshot
byid = {a['activity_id']: a for a in A}
preds = {a['activity_id']: [] for a in A}
for p, s in REL: preds[s].append(p)
order, seen = [], set()
def visit(x):
    if x in seen: return
    seen.add(x); [visit(p) for p in preds[x]]; order.append(x)
[visit(a['activity_id']) for a in A]
ES, EF = {}, {}
for x in order:
    a = byid[x]; c = C[a['calendar_id']]
    if a['_st'] == 'P':
        ES[x] = c.on_after(a['_as']); EF[x] = c.add(c.next(DD), a['_dur'] - 1); continue
    pe = c.next(DD)
    for p in preds[x]:
        v = EF[p] if a['activity_type'] == 'FINISH_MS' else c.next(EF[p])
        pe = max(pe, v)
    if x.endswith('-6000') and not preds[x]: pe = max(pe, c.on_after(HOLD[x[8:11]]))
    if a['activity_type'] == 'FINISH_MS': ES[x] = EF[x] = pe
    else: ES[x] = pe; EF[x] = c.add(pe, a['_dur'] - 1)
# baseline: E05 fronts and their lifts ~4 months late, the rest of the chain ~115 d late
def slip(x):
    a = byid[x]
    if a['activity_type'] == 'FINISH_MS': return {'MS-K1-05': 20, 'MS-K1-08': 60}.get(a['milestone_id'], 115)
    if x.startswith('F20-STR-M0') and x[9:11] in ('03', '04', '08'): return 118
    if x.startswith('F20-STR-'): return 40
    return 115 if a['phase_code'] in ('C', 'H', 'I') else 30
SNAP = []
for a in A:
    x = a['activity_id']; bf = EF[x] - dt.timedelta(days=slip(x)); bs = ES[x] - dt.timedelta(days=slip(x))
    a['bl_start'], a['bl_finish'] = S(bs), S(bf)
    SNAP.append(dict(snapshot_id='K1-UP2026_11', activity_id=x, contract_id='K1', early_start=S(ES[x]), early_finish=S(EF[x]), late_finish=S(EF[x]),
                     actual_start=S(ES[x]) if a['_st'] == 'P' else '', actual_finish='', bl_start=S(bs), bl_finish=S(bf), total_float_wd=0, is_critical='TRUE',
                     is_near_critical='FALSE', is_driving='TRUE', pred_count=len(preds[x]), succ_count=0, lead_count=0, lag_count=0, non_fs_count=0, hard_constraint='FALSE',
                     is_high_duration='FALSE', is_invalid_date='FALSE', is_resource_loaded='TRUE', is_missed='FALSE', pct_complete=0.3 if a['_st'] == 'P' else 0))

# ---------------------------------------------------------------- write tables
ac, arows = rd('SCHEDULE/dim_activity.csv')
taken = set(WPS) | {a['activity_id'] for a in A}
moved = {'WP-C-F20-PIP-03': 'WP-C-F20-PIP-01', 'WP-C-F20-PIP-04': 'WP-C-F20-PIP-02', 'WP-C-F20-ELE-03': 'WP-C-F20-ELE-01',
         'WP-C-F20-ELE-04': 'WP-C-F20-ELE-02', 'WP-C-F20-INS-03': 'WP-C-F20-INS-01', 'WP-C-F20-INS-04': 'WP-C-F20-INS-02'}
kms = set(MS.values())
arows = [r for r in arows if r['activity_id'] not in kms]
for r in arows:
    r['wp_id'] = moved.get(r['wp_id'], r['wp_id'])
newc = ac + [c for c in ('calendar_id', 'budget_qty', 'budget_mh', 'uom', 'norm_id', 'po_no', 'milestone_id') if c not in ac]
wr('SCHEDULE/dim_activity.csv', newc, arows + [{k: v for k, v in a.items() if not k.startswith('_')} for a in A])
for fn in ('SCHEDULE/fact_schedule_snapshot__UP2026_11.csv',):
    sc, srows = rd(fn); srows = [r for r in srows if r['activity_id'] not in kms]
    for r in srows:                     # as in a P6 export: early dates of a completed activity are its actual dates
        if r['actual_finish'] and not r['early_finish']:
            r['early_start'] = r['early_start'] or r['actual_start'] or r['actual_finish']; r['early_finish'] = r['actual_finish']
    wr(fn, sc, srows + SNAP)
wc, wrows = rd('MASTER/dim_wp.csv')
wrows = [r for r in wrows if r['wp_id'] not in WPS]
for w in ('WP-M-F20-MS',):
    if not any(r['wp_id'] == w for r in wrows): wrows.append(dict(wp_id=w, wp_name='K1 key milestones', contract_id='K1', phase_code='M', facility_code='F20', disc_code='PMT', area_code='F20', subcon_id='', budget_usd=0, ca_id=''))
wr('MASTER/dim_wp.csv', wc + ['calendar_id', 'location_code', 'norm_id', 'basis_qty', 'basis_uom'], wrows + list(WPS.values()))
mc, mrows = rd('MASTER/dim_milestone.csv')
for r in mrows:
    if r['milestone_id'] in MS: r['bl_date'] = byid[MS[r['milestone_id']]]['bl_finish']
wr('MASTER/dim_milestone.csv', mc, mrows)
pc, prows = rd('EXECUTION/fact_productivity.csv')
wr('EXECUTION/fact_productivity.csv', pc + [c for c in ('pi_4wk', 'pi_cum', 'remaining_qty') if c not in pc], prows + PROD)
wr('MASTER/dim_calendar.csv', ['calendar_id', 'calendar_name', 'days_per_week', 'shifts_per_day', 'hours_per_day'],
   [dict(calendar_id=k, calendar_name=v[0], days_per_week=v[1], shifts_per_day=v[2], hours_per_day=v[3]) for k, v in CALS.items()])
cd = []
for k in CALS:
    x = D('2026-05-01'); ws = set(DAYS[k])
    while x <= D('2030-12-31'): cd.append(dict(calendar_id=k, date_key=S(x), is_workday='TRUE' if x in ws else 'FALSE')); x += dt.timedelta(days=1)
wr('MASTER/dim_calendar_day.csv', ['calendar_id', 'date_key', 'is_workday'], cd)
wr('MASTER/dim_norm.csv', ['norm_id', 'norm_name', 'disc_code', 'uom', 'basis', 'unit_rate_mh_per_uom', 'crew_id', 'crew_size', 'hours_per_day', 'lead_per_crew', 'crew_output_per_day', 'vessel_days_per_uom', 'hs_limit_m', 'status'],
   [dict(norm_id=v[0], norm_name=NAMES[k], disc_code=k, uom=v[1], basis='MH_PER_UOM', unit_rate_mh_per_uom=v[2], crew_id=v[3], crew_size=v[4], hours_per_day=v[5], lead_per_crew=v[6],
         crew_output_per_day=round(v[4] * v[5] / v[2], 2), vessel_days_per_uom='', hs_limit_m='', status='INDICATIVE') for k, v in NORMS.items()])
arc, arows2 = rd('MASTER/dim_area.csv')
for r in arows2: r['work_area_m2'] = 1200 + 40 * int(r['area_code'][-2:]) if r['area_code'].startswith('F20-M') else ''
wr('MASTER/dim_area.csv', arc + ['work_area_m2'], arows2)
wr('MASTER/dim_vessel.csv', ['vessel_id', 'vessel_name', 'vessel_type', 'crane_capacity_t', 'hs_limit_m', 'day_rate_usd', 'pob'],
   [dict(vessel_id='VS01', vessel_name='Yard heavy-lift crane barge', vessel_type='HLV', crane_capacity_t=6000, hs_limit_m=2.0, day_rate_usd=280000, pob=60),
    dict(vessel_id='VS02', vessel_name='Accommodation support vessel', vessel_type='ASV', crane_capacity_t=50, hs_limit_m=2.5, day_rate_usd=95000, pob=250)])
wt = {m: 2600 + 110 * i for i, m in enumerate(LIFT_ORDER)}
wr('EXECUTION/fact_lift.csv', ['lift_id', 'module_no', 'vessel_id', 'bl_date', 'plan_date', 'actual_date', 'lift_weight_t'],
   [dict(lift_id='LFT-F20-' + m, module_no='F20-' + m, vessel_id='VS01', bl_date=byid['F20-STR-%s-1100' % m]['bl_finish'], plan_date=S(EF['F20-STR-%s-1100' % m]), actual_date='', lift_weight_t=wt[m]) for m in LIFT_ORDER])
wc2, wrows2 = rd('EXECUTION/fact_weight_report.csv')
for i, rdte in enumerate(('2026-10-31', '2026-11-14')):
    for m in LIFT_ORDER: wrows2.append(dict(weight_report_no='WR-P8-%d-%s' % (i, m), report_date=rdte, module_no='F20-' + m, predicted_weight_t=wt[m] + 15 * i, weight_class='CLASS_B'))
wr('EXECUTION/fact_weight_report.csv', wc2, wrows2)
nd = []
for k in range(5):
    we = friday(DD) - dt.timedelta(weeks=k)
    for m, rr in (('03', 0.071), ('04', 0.064), ('07', 0.038), ('08', 0.058)):
        nd.append(dict(week_ending=S(we), area_code='F20-M' + m, weld_category='PIPE_DSS', welds_tested=180, welds_rejected=round(180 * rr)))
        nd.append(dict(week_ending=S(we), area_code='F20-M' + m, weld_category='PIPE_CS', welds_tested=260, welds_rejected=round(260 * 0.021)))
wr('EXECUTION/fact_ndt.csv', ['week_ending', 'area_code', 'weld_category', 'welds_tested', 'welds_rejected'], nd)
ec, erows = rd('CONTRACT/fact_event.csv')
EXC = {'K1-EV-003': 'NE', 'K1-EV-005': 'NE', 'K1-EV-006': 'NE', 'K1-EV-001': 'NE', 'K1-EV-002': 'EN', 'K1-EV-004': 'EC'}
for r in erows: r['excusability'] = EXC.get(r['event_id'], 'EC'); r['cause_ref'] = 'CTR_RISK' if r['excusability'] == 'NE' else 'EMP_RISK'
wr('CONTRACT/fact_event.csv', ec + ['excusability', 'cause_ref'], erows)
cc, crows = rd('MASTER/dim_control_account.csv')
for ph, usd, mh in (('C', 98400000, 1200000), ('H', 31160000, 380000)):
    crows.append(dict(ca_id='CA-K1-F20-%s-L' % ph, contract_id='K1', facility_code='F20', disc_code='LAB', cam_obs_code='CAM-K1-F20', ev_method='PHYS', wp_id='', phase_code=ph, cost_type='L', bac_usd=usd, bac_mh=mh, pmb_version='PMB-0'))
wr('MASTER/dim_control_account.csv', cc, crows)
for t in ('recovery_plan', 'recovery_action', 'recovery_tracking'):
    shutil.copyfile(SEED / (t + '.csv'), OUT / 'CONTRACT' / (t + '.csv'))
print('activities +%d, relations %d, productivity rows +%d, fronts %d' % (len(A), len(REL), len(PROD), len(WPS)))
for mid in ('MS-K1-08', 'MS-K1-09', 'MS-K1-11', 'MS-K1-13', 'MS-K1-16', 'MS-K1-17', 'MS-K1-18'):
    a = byid[MS[mid]]; print('  %-9s forecast %s baseline %s' % (mid, S(EF[MS[mid]]), a['bl_finish']))
for m in ('M03', 'M04', 'M08'): print('  lift %s forecast %s' % (m, S(EF['F20-STR-%s-1100' % m])))
