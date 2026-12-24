"""Adds the tables of the statistics view to the synthetic test data: manhours, quantities, inspection records, punch items, certificates, weld tests.
usage: python3 -I d3_teststats.py <data set of d3_testdata.py> <target data set>        (the target must not exist)"""
import csv, datetime as dt, pathlib, random, shutil, sys
from collections import defaultdict

SRC, DST = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); R = random.Random(19); DD = dt.date(2026, 11, 20)
if DST.exists(): sys.exit('the target folder exists already: choose a new one')
shutil.copytree(SRC, DST)
rd = lambda p: list(csv.DictReader(open(DST / p, encoding='utf-8', newline='')))


def wr(p, rows):
    with open(DST / p, 'w', encoding='utf-8', newline='') as f: w = csv.DictWriter(f, list(rows[0]), extrasaction='ignore', lineterminator='\n'); w.writeheader(); w.writerows(rows)


day = lambda s: dt.date.fromisoformat(s[:10]); iso = lambda d: d.isoformat(); W = lambda n: DD - dt.timedelta(days=7 * n)
UOM = {'HUL': ('t', 95), 'STR': ('t', 85), 'PIP': ('dia-in', 1.9), 'MEC': ('nos', 210), 'MEC-S': ('nos', 210), 'MEC-R': ('nos', 210), 'ELE': ('m', .32), 'INS': ('m', .4), 'CTG': ('m2', .8), 'CIV': ('m3', 9)}
TR = {'HUL': 'FAB', 'STR': 'FAB', 'PIP': 'PIP', 'MEC': 'MEC', 'ELE': 'ELE', 'INS': 'INS'}
acts = rd('SCHEDULE/dim_activity.csv'); wps = rd('MASTER/dim_wp.csv'); by = {a['activity_id']: a for a in acts}; wm = defaultdict(float); wq = defaultdict(float)
for a in acts:
    c = a['phase_code'] in 'CIH'; mh = round(float(a['budget_usd'] or 0) / R.uniform(48, 66)) if c else 0; a['budget_mh'] = mh or ''; u = UOM.get(a['disc_code'])
    if c and u and mh: a['uom'] = u[0]; a['budget_qty'] = round(mh / u[1], 1); wq[a['wp_id']] += a['budget_qty']; a['roc_set'] = a['roc_set'] or 'QTY'
    wm[a['wp_id']] += mh
wr('SCHEDULE/dim_activity.csv', acts)
for w in wps: w['budget_mh'] = round(wm[w['wp_id']]) or ''; w['basis_qty'] = round(wq[w['wp_id']]) or ''; w['basis_uom'] = (UOM.get(w['disc_code']) or ('',))[0]
wr('MASTER/dim_wp.csv', wps)

prog = rd('EXECUTION/fact_progress_weekly.csv'); prog.sort(key=lambda r: (r['activity_id'], r['week_ending'])); last = {}; earn = defaultdict(float); qty = []; STEP = [('QTY-01', .35), ('QTY-02', .4), ('QTY-03', .25)]
for r in prog:
    a = by[r['activity_id']]; mh = float(a['budget_mh'] or 0); p = float(r['pct_complete'] or 0); q = last.get(r['activity_id'], 0); last[r['activity_id']] = p
    r['wp_id'] = a['wp_id']; r['earned_mh_cum'] = round(mh * p, 1); r['earned_mh_wk'] = round(mh * (p - q), 1)
    if mh: earn[a['wp_id'], r['week_ending']] += mh * (p - q)
    if mh and a['budget_qty'] and p > q:
        left = p
        for s, w in STEP:
            d = min(left, w); left -= d
            if d > 0: qty.append(dict(week_ending=r['week_ending'], activity_id=a['activity_id'], roc_step_id=s, contract_id=a['contract_id'], qty_cum=round(float(a['budget_qty']) * d / w, 2), uom=a['uom'], unit_rate_mh='', step_weight_pct=w))
wr('EXECUTION/fact_progress_weekly.csv', prog); wr('EXECUTION/fact_quantity.csv', qty)
wd = {w['wp_id']: w for w in wps}; pi = {w: R.uniform(.78, 1.08) for w in wm}
wr('EXECUTION/fact_manhour.csv', [dict(week_ending=w, contract_id=wd[p]['contract_id'], wp_id=p, trade_code=TR.get(wd[p]['disc_code'], 'FAB'), location_code=wd[p]['location_code'], mh_class='DIRECT', employer_entity_id='', mh_total=round(e / pi[p] / R.uniform(.9, 1.1), 1)) for (p, w), e in sorted(earn.items()) if e > 1])

tags = rd('MASTER/dim_tag.csv'); sysm = rd('MASTER/dim_system.csv'); live = sorted({t['system_code'] for t in tags if t['system_code']}); comp, cert, no = [], [], 0
for s in sysm: s['contract_id'] = 'K1'; s['rfsu_critical'] = 'TRUE' if s['system_code'][-2:] in ('11', '31', '80') else 'FALSE'
wr('MASTER/dim_system.csv', sysm)
for s in live:
    k = R.uniform(.25, .8)
    for it in ('A', 'B'):
        for disc in ('MEC', 'PIP', 'ELE', 'INS'):
            sc = R.randint(40, 180) if it == 'A' else R.randint(10, 50); end = k * (1 if it == 'A' else .3)
            for n in range(26, -1, -1): x = max(0, 1 - n / 26) ** 1.3; comp.append(dict(week_ending=iso(W(n)), contract_id='K1', system_code=s, disc_code=disc, itr_type='ITR-' + it, itr_scope=sc, itr_plan_cum=round(sc * min(1, end * 1.12) * x), itr_done_cum=round(sc * end * x)))
    for j, c in enumerate(('MCC', 'RFC', 'RFSU')): bl = DD + dt.timedelta(days=R.randint(-60, 60) + 50 * j); fc = bl + dt.timedelta(days=R.randint(0, 40)); ok = fc <= DD; no += 1; cert.append(dict(cert_no='CERT-%04d' % no, contract_id='K1', system_code=s, cert_type=c, bl_date=iso(bl), forecast_date=iso(fc), actual_date=iso(fc) if ok else '', status='SIGNED' if ok else 'OPEN', punch_a_open=0))
wr('EXECUTION/fact_completion.csv', comp); wr('EXECUTION/fact_system_cert.csv', cert); pun = []
for i in range(420):
    t = R.choice(tags); d0 = DD - dt.timedelta(days=int(200 * R.random() ** 1.6)); cl = d0 + dt.timedelta(days=R.randint(5, 110)); done = cl <= DD
    pun.append(dict(punch_no='PL-%05d' % (i + 1), contract_id=t['contract_id'] or 'K1', system_code=t['system_code'], tag_no=t['tag_no'], disc_code=t['disc_code'], punch_cat=R.choices('ABC', (15, 55, 30))[0], status='CLOSED' if done else 'OPEN', raised_date=iso(d0), target_date=iso(d0 + dt.timedelta(days=30)), cleared_date=iso(cl) if done else '', action_entity_id='', description='Check and close out'))
wr('EXECUTION/fact_punch.csv', pun); ndt = []
for a in ['F20-M%02d' % i for i in range(1, 13)] + ['F20-PR', 'F10-Z01', 'F10-Z03', 'F30-A01']:
    b = R.uniform(.012, .055)
    for n in range(24, -1, -1):
        for c, f in (('PIPE_CS', 1), ('PIPE_DSS', 1.6)): t = R.randint(30, 160); ndt.append(dict(week_ending=iso(W(n)), area_code=a, weld_category=c, welds_tested=t, welds_rejected=sum(R.random() < b * f for _ in range(t))))
wr('EXECUTION/fact_ndt.csv', ndt); print('written:', DST, len(qty), 'quantity rows,', len(comp), 'record rows,', len(pun), 'punch items')
