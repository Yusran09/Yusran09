"""P7 screening – test-only augmentation of the P5/P6 fixture with the tables and columns the P7 cost layer reads.
Values are derived from the existing fixture rows (same contracts, CAs, WPs, milestones, events) so pages render with
plausible, internally consistent numbers. TEST DATA ONLY – never shipped.
usage: python3 -I p7_testdata.py <fixture ADH_FPSO_Master_Dataset> <out folder>"""
import csv, datetime as dt, pathlib, random, shutil, sys, collections

SRC, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
if OUT.exists(): shutil.rmtree(OUT)
shutil.copytree(SRC, OUT)
RND = random.Random(20261031)
CUT, DD = '2026-10-31', '2026-11-20'
LSTK = ('K1', 'K2', 'K3', 'K4')


def R(p):
    with open(OUT / p, newline='', encoding='utf-8') as f: return list(csv.DictReader(f))


def W(p, rows, cols=None):
    cols = cols or list(rows[0].keys())
    with open(OUT / p, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=cols, extrasaction='ignore'); w.writeheader(); w.writerows(rows)


def num(x):
    try: return float(x)
    except (TypeError, ValueError): return 0.0


def d(s): return dt.date.fromisoformat(s[:10])
def iso(x): return x.isoformat()
def add(s, k): return iso(d(s) + dt.timedelta(days=k))
def mend(s):
    x = d(s); n = dt.date(x.year + (x.month == 12), x.month % 12 + 1, 1); return iso(n - dt.timedelta(days=1))
def madd(me, k):
    x = d(me); y, m = x.year, x.month + k; y += (m - 1) // 12; m = (m - 1) % 12 + 1
    n = dt.date(y + (m == 12), m % 12 + 1, 1); return iso(n - dt.timedelta(days=1))
def fri(s): x = d(s); return iso(x + dt.timedelta(days=(4 - x.weekday()) % 7))
def r2(v): return round(v, 2)


# ---------------------------------------------------------------- masters
con = R('MASTER/dim_contract.csv'); CON = {c['contract_id']: c for c in con}
FORM = {'K0': 'Owner budget (Company)', 'K1': 'FIDIC 2017 Yellow Book – LSTK EPCI', 'K2': 'FIDIC 2017 Silver Book – LSTK EPCI',
        'K3': 'FIDIC 2017 Yellow Book – LSTK EPC', 'K4': 'FIDIC 2017 Silver Book – LSTK EPC', 'K5': 'Call-off services (reimbursable)'}
LDR = {'K1': 1325000, 'K2': 590000, 'K3': 230000, 'K4': 195000}
for c in con:
    k = c['contract_id']; aca = num(c['aca_usd'])
    c['contract_form'] = FORM[k]
    c['dd_rate_usd_day'] = LDR.get(k, '')
    c['dd_cap_usd'] = round(0.10 * aca) if k in LSTK else ''
    c['retention_limit_usd'] = round(0.05 * aca) if k in LSTK else ''
W('MASTER/dim_contract.csv', con)

evm = R('COST/fact_evm_monthly.csv')
wp = R('MASTER/dim_wp.csv')
ca = R('MASTER/dim_control_account.csv')
bac_ca = {r['ca_id']: num(r['bac_usd']) for r in evm if r['month_end'] == CUT}
wps_of = collections.defaultdict(list)
for w in wp: wps_of[w['ca_id']].append(w)
REP = {k: max(v, key=lambda w: num(w['budget_usd']))['wp_id'] for k, v in wps_of.items()}
MHW = {'E': 1.0, 'P': 0.08, 'C': 1.6}
k1 = [c for c in ca if c['contract_id'] == 'K1']
tot_w = sum(bac_ca[c['ca_id']] * MHW[c['ca_id'][-1]] for c in k1)
BAC_MH = {c['ca_id']: round(42_000_000 * bac_ca[c['ca_id']] * MHW[c['ca_id'][-1]] / tot_w) for c in k1}
for c in ca:
    i = c['ca_id']
    c['wp_id'] = REP.get(i, '')
    c['phase_code'] = i[-1]
    c['cost_type'] = 'CONTRACT' if c['contract_id'] in LSTK else ('OWNER' if c['contract_id'] == 'K0' else 'SERVICES')
    c['bac_usd'] = round(bac_ca.get(i, 0))
    c['bac_mh'] = BAC_MH.get(i, '')
    c['pmb_version'] = 'PMB-0'
W('MASTER/dim_control_account.csv', ca)

ms = R('MASTER/dim_milestone.csv'); MSD = {m['milestone_id']: m for m in ms}
sec = R('MASTER/dim_section.csv')
secs = collections.defaultdict(list)
for s in sec:
    if s['completion_ms_id'] in MSD: secs[s['contract_id']].append((MSD[s['completion_ms_id']]['bl_date'], s['section_id']))
for m in ms:
    L = sorted(secs.get(m['contract_id'], []))
    m['section_id'] = next((sid for bd, sid in L if m['bl_date'] <= bd), L[-1][1] if L else '')
W('MASTER/dim_milestone.csv', ms)

imp = R('CONTRACT/fact_impact.csv')
drk = R('CONTRACT/dim_risk.csv')
rk_ms = {}
for r in imp:
    if r['source_type'] == 'RISK' and r['milestone_id']: rk_ms.setdefault(r['source_ref'], r['milestone_id'])
for r in drk: r['milestone_id'] = rk_ms.get(r['risk_id'], '')
W('CONTRACT/dim_risk.csv', drk)

# ---------------------------------------------------------------- fact_evm_monthly / fact_eac_monthly
by_ca = collections.defaultdict(list)
for r in evm: by_ca[r['ca_id']].append(r)
for k, rows in by_ca.items():
    rows.sort(key=lambda r: r['month_end']); prev = 0.0
    bm = BAC_MH.get(k)
    for r in rows:
        ac = num(r['ac_usd_cum']); am = ac - prev; prev = ac
        r['ac_usd_month'] = round(am)
        r['certified_usd_cum'] = round(max(0.0, ac - 0.65 * am))
        b = num(r['bac_usd']) or 1
        if bm:
            r['bac_mh'] = bm; r['pv_mh_cum'] = round(bm * num(r['pv_usd_cum']) / b); r['ev_mh_cum'] = round(bm * num(r['ev_usd_cum']) / b)
            r['ac_mh_cum'] = round(bm * num(r['ev_usd_cum']) / b / 0.87)
        else:
            r['bac_mh'] = r['pv_mh_cum'] = r['ev_mh_cum'] = r['ac_mh_cum'] = ''
W('COST/fact_evm_monthly.csv', evm, list(evm[0].keys()))
eac = R('COST/fact_eac_monthly.csv')
for r in eac: r['eac_mh_official'] = round(BAC_MH[r['ca_id']] * 1.07) if r['ca_id'] in BAC_MH else ''
W('COST/fact_eac_monthly.csv', eac)
EAC_CUT = collections.defaultdict(float); AC_CUT = collections.defaultdict(float)
for r in eac:
    if r['month_end'] == CUT: EAC_CUT[r['contract_id']] += num(r['eac_usd_official'])
for r in evm:
    if r['month_end'] == CUT: AC_CUT[r['contract_id']] += num(r['ac_usd_cum'])

# ---------------------------------------------------------------- fact_budget_timephased (future PMB per CA-month, scaled to BAC − PV cut)
pvw = R('SCHEDULE/fact_pv_weekly.csv')
WP2CA = {w['wp_id']: w['ca_id'] for w in wp}
fut = collections.defaultdict(lambda: collections.defaultdict(float)); pvall = collections.defaultdict(float)
for r in pvw:
    c = WP2CA.get(r['wp_id']); v = num(r['pv_usd_wk'])
    if not c: continue
    pvall[c] += v
    me = mend(r['week_ending'])
    if me > CUT: fut[c][me] += v
pv_cut = {r['ca_id']: num(r['pv_usd_cum']) for r in evm if r['month_end'] == CUT}
bt = []
for c in sorted(bac_ca):
    need = bac_ca[c] - pv_cut.get(c, 0); f = fut.get(c) or {}
    if not f and need > 1: f = {madd(CUT, i): 1.0 for i in range(1, 13)}
    s = sum(f.values()) or 1
    for me in sorted(f):
        bt.append({'ca_id': c, 'contract_id': c.split('-')[1], 'month_end': me, 'budget_version': 'PMB-0', 'pv_usd_month': round(need * f[me] / s)})
W('COST/fact_budget_timephased.csv', bt)
FUTK = collections.defaultdict(lambda: collections.defaultdict(float))
for r in bt: FUTK[r['contract_id']][r['month_end']] += num(r['pv_usd_month'])

# ---------------------------------------------------------------- VO / trend / claims / events / recovery / impact / risk
vo = R('COST/fact_vo.csv')
vo_ms = {}
for r in imp:
    if r['source_type'] == 'VO' and r['milestone_id']: vo_ms.setdefault(r['source_ref'], r['milestone_id'])
main_ca = {}
for c in ca:
    k = c['contract_id']
    if k not in main_ca or bac_ca.get(c['ca_id'], 0) > bac_ca.get(main_ca[k], 0): main_ca[k] = c['ca_id']
for v in vo:
    v['ca_id'] = main_ca[v['contract_id']]
    v['approval_date'] = v['status_date'] if v['status'] == 'APPROVED' else ''
    v['instruction_date'] = add(v['submission_date'], -14)
    v['claimed_days'] = v['time_impact_d']; v['approved_days'] = round(0.7 * num(v['time_impact_d'])) if v['status'] == 'APPROVED' else ''
    v['milestone_id'] = vo_ms.get(v['vo_no'], ''); v['event_id'] = ''; v['trend_no'] = ''; v['bcr_ref'] = ''
W('COST/fact_vo.csv', vo)

tr = R('COST/fact_trend.csv')
TT = {'K1-TR-019': 'QUANTITY', 'K2-TR-006': 'PRICE', 'K3-TR-004': 'SCHEDULE', 'K4-TR-004': 'SCOPE', 'K5-TR-004': 'PRICE'}
for t in tr: t.update(trend_type=TT.get(t['trend_no'], 'ESTIMATE'), ca_id=main_ca[t['contract_id']], vo_no='', risk_id='', event_id='')
appr = [v for v in vo if v['status'] == 'APPROVED' and v['contract_id'] == 'K1']
tr += [dict(trend_no='K1-TR-012', contract_id='K1', title='Topsides piping & E&I rework manhours', status='OPEN', cost_est_usd='12500000.0', probability_pct='0.7', raised_date='2026-04-10',
            trend_type='PRODUCTIVITY', ca_id='CA-K1-F20-C', vo_no='', risk_id='RSK-002', event_id='K1-EV-005'),
       dict(trend_no='K1-TR-015', contract_id='K1', title='Owner-requested sampling system change', status='CONVERTED_VO', cost_est_usd=appr[0]['approved_usd'] if appr else '0',
            probability_pct='1.0', raised_date='2026-02-06', trend_type='SCOPE', ca_id=main_ca['K1'], vo_no=appr[0]['vo_no'] if appr else '', risk_id='', event_id=''),
       dict(trend_no='K2-TR-003', contract_id='K2', title='Additional ROV survey spread', status='REJECTED', cost_est_usd='2200000.0', probability_pct='0.3', raised_date='2026-03-20',
            trend_type='ESTIMATE', ca_id=main_ca['K2'], vo_no='', risk_id='', event_id=''),
       dict(trend_no='K4-TR-002', contract_id='K4', title='Scaffolding productivity on legacy train', status='OPEN', cost_est_usd='3100000.0', probability_pct='0.35', raised_date='2026-07-02',
            trend_type='PRODUCTIVITY', ca_id=main_ca['K4'], vo_no='', risk_id='RSK-013', event_id='')]
W('COST/fact_trend.csv', tr)

EVC = {'K1-EV-005': ('CONTRACTOR', 'CONTRACTOR_PRODUCTIVITY', 'RSK-002'), 'K1-EV-002': ('CONTRACTOR', 'VENDOR_LATE', 'RSK-001'), 'K2-EV-002': ('EMPLOYER', 'OTHER_CONTRACTOR', 'RSK-009'),
       'K5-EV-001': ('EMPLOYER', 'SUBCON_PERFORMANCE', 'RSK-014'), 'K4-EV-002': ('EMPLOYER', 'UNFORESEEABLE_PHYSICAL', 'RSK-013'), 'K1-EV-001': ('CONTRACTOR', 'VENDOR_LATE', ''),
       'K1-EV-003': ('CONTRACTOR', 'OTHER_CONTRACTOR', ''), 'K1-EV-004': ('NEUTRAL', 'AUTHORITY_DELAY', ''), 'K1-EV-006': ('CONTRACTOR', 'QUALITY_REWORK', ''),
       'K2-EV-001': ('CONTRACTOR', 'QUALITY_REWORK', 'RSK-010'), 'K3-EV-001': ('NEUTRAL', 'ADVERSE_CLIMATE', 'RSK-011'), 'K4-EV-001': ('EMPLOYER', 'AUTHORITY_DELAY', ''),
       'K5-EV-002': ('EMPLOYER', 'UNFORESEEABLE_PHYSICAL', 'RSK-014')}
ev = R('CONTRACT/fact_event.csv')
for e in ev:
    rp, cat, rid = EVC.get(e['event_id'], ('NEUTRAL', 'OTHER', ''))
    e.update(start_date=e['event_date'], awareness_date=e['event_date'], responsible_party=rp, event_category=cat, risk_id=rid)
W('CONTRACT/fact_event.csv', ev)

cl = R('CONTRACT/fact_claim_eot.csv')
CLE = {'K1-CL-001': 'K1-EV-003', 'K1-CL-003': 'K1-EV-002', 'K1-CL-004': 'K1-EV-004', 'K2-CL-001': 'K2-EV-002', 'K4-CL-001': 'K4-EV-001', 'K3-CL-001': 'K3-EV-001'}
for c in cl:
    s = c['status']
    c['noc_date'] = c['notice_date']
    c['fdc_date'] = add(c['notice_date'], 42) if s in ('PARTICULARS', 'CONSULTATION', 'AGREED', 'DETERMINED') else ''
    c['determination_date'] = add(c['agree_deadline'], -10) if s in ('AGREED', 'DETERMINED') else ''
    c['cost_determined_usd'] = round(num(c['cost_claimed_usd']) * (0.5 if s == 'DETERMINED' else 0.8)) if s in ('AGREED', 'DETERMINED') else ''
    c['event_id'] = CLE.get(c['claim_id'], ''); c['time_bar_status'] = 'LAPSED' if s == 'LAPSED' else 'IN_TIME'; c['sub_clause_basis'] = '20.2'
W('CONTRACT/fact_claim_eot.csv', cl)

ra = R('CONTRACT/fact_recovery_action.csv')
AT = ['ADDITIONAL_RESOURCES', 'OUTSOURCING', 'ROSTER', 'RESEQUENCE', 'PARALLEL_WORK']
for i, a in enumerate(ra):
    s = a['status']; dr = num(a['days_recovered'])
    a['action_type'] = AT[i % len(AT)]
    a['cost_bearer'] = 'CONTRACTOR' if a['contract_id'] in ('K1', 'K4') else 'COMPANY'
    if a['action_id'] == 'RA-K1-010': a['cost_bearer'] = 'TBD (Company acceleration)'
    a['planned_recovery_d'] = dr
    a['achieved_recovery_d'] = dr if s == 'COMPLETED' else (round(dr * 0.6, 1) if s == 'IN_PROGRESS' else '')
    a['end_date'] = add(a['start_date'], 120)
W('CONTRACT/fact_recovery_action.csv', ra)

for r in imp:
    r['impact_line_id'] = r['impact_id']; r['impact_basis'] = 'RISK_ML' if r['source_type'] == 'RISK' else 'ISOLATED'; r['interface_id'] = 'IF-004' if r['source_ref'] in ('K2-EV-002', 'RSK-009') else ''
W('CONTRACT/fact_impact.csv', imp)

PS = {1: 0.1, 2: 0.3, 3: 0.5, 4: 0.7, 5: 0.9}
rk = R('CONTRACT/fact_risk.csv')
for r in rk:
    ml = num(r['cost_ml_usd']); p = num(r['emv_usd']) / ml if ml else PS.get(int(num(r['p_score']) or 3), 0.5)
    r['probability_pct'] = round(min(0.95, max(0.05, p)), 3)
W('CONTRACT/fact_risk.csv', rk)

# ---------------------------------------------------------------- IPC register (LSTK), cash flow, commitment, forex, QRA
cert_m = collections.defaultdict(lambda: collections.defaultdict(float))
for r in evm:
    cert_m[r['contract_id']][r['month_end']] += num(r['certified_usd_cum'])
ipc, paid_m = [], collections.defaultdict(lambda: collections.defaultdict(float))
for k in LSTK:
    aca = num(CON[k]['aca_usd']); adv = 0.10 * aca; rec_left = adv; ret_lim = 0.05 * aca; ret = 0.0; prev = 0.0; cum = 0.0; n = 0
    for me in sorted(cert_m[k]):
        g = cert_m[k][me] - prev; prev = cert_m[k][me]
        if g <= 0 and n > 0: continue
        n += 1; no = '%s-IPC-%03d' % (k, n)
        st = add(me, 5); iss = add(st, 28); due = add(iss, 56)
        late = RND.choice([-3, 0, 0, 0, 2, 9, 0, 0])
        paid = add(due, late) if add(due, late) <= DD else ''
        base = dict(ipc_no=no, contract_id=k, period_end=me, statement_date=st, ipc_issue_date=iss, payment_due_date=due, paid_date=paid, vo_no='', ca_id='')
        lines = []
        if n == 1: lines.append(('ADVANCE', adv))
        if g > 0:
            lines.append(('MILESTONE', g)); cum += g
            if cum > 0.10 * aca and rec_left > 0:
                rc = min(rec_left, 0.15 * g); rec_left -= rc; lines.append(('ADVANCE_RECOVERY', -rc))
            if ret < ret_lim:
                rt = min(ret_lim - ret, 0.05 * g); ret += rt; lines.append(('RETENTION', -rt))
        for lt, v in lines:
            ipc.append(dict(base, line_type=lt, certified_usd=round(v), claimed_usd=round(v * 1.03) if lt == 'MILESTONE' else round(v)))
            if paid: paid_m[k][mend(paid)] += v
W('COST/fact_ipc_payment.csv', ipc)

pvm = collections.defaultdict(lambda: collections.defaultdict(float)); acm = collections.defaultdict(lambda: collections.defaultdict(float))
for r in evm:
    pvm[r['contract_id']][r['month_end']] += num(r['pv_usd_month']); acm[r['contract_id']][r['month_end']] += num(r['ac_usd_month'])
for k, f in FUTK.items():
    for me, v in f.items(): pvm[k][me] += v
cf = []
for k in sorted(CON):
    lag = 3 if k in LSTK else 1; net = 0.95 if k in LSTK else 1.0
    for me in sorted(pvm[k]):
        v = pvm[k][me]
        if v: cf.append(dict(month_end=madd(me, lag), contract_id=k, cf_version='BL', gross_usd=round(v), net_payment_usd=round(v * net)))
    src = paid_m[k] if k in LSTK else {madd(me, 1): v for me, v in acm[k].items()}
    for me in sorted(src):
        if me <= CUT and src[me]: cf.append(dict(month_end=me, contract_id=k, cf_version='ACTUAL', gross_usd=round(src[me]), net_payment_usd=round(src[me])))
    paid_k = sum(v for me, v in src.items() if me <= CUT)
    etc = max(0.0, EAC_CUT[k] - paid_k); f = FUTK.get(k) or {}
    sh = {madd(me, lag): v for me, v in f.items()}
    for i in range(1, lag + 1): sh[madd(CUT, i)] = sh.get(madd(CUT, i), 0) + (AC_CUT[k] - paid_k) / lag   # incurred, not yet paid
    s = sum(sh.values()) or 1
    for me in sorted(sh):
        if me > CUT: cf.append(dict(month_end=me, contract_id=k, cf_version='FORECAST', gross_usd=round(etc * sh[me] / s), net_payment_usd=round(etc * sh[me] / s * net)))
W('COST/fact_cashflow.csv', cf)

cm = []
PO = {'K0': [('2024-07-15', 'SERVICE_ORDER', 62e6), ('2024-09-30', 'SERVICE_ORDER', 38e6), ('2025-02-14', 'PO', 21e6), ('2025-08-29', 'SERVICE_ORDER', 17e6), ('2026-03-31', 'PO', 12e6), ('2026-11-06', 'SERVICE_ORDER', 4e6)],
      'K5': [('2025-04-30', 'SERVICE_ORDER', 410e6), ('2025-05-30', 'PO', 96e6), ('2025-09-30', 'PO', 64e6), ('2026-01-30', 'SERVICE_ORDER', 88e6), ('2026-06-30', 'PO', 41e6), ('2026-11-13', 'PO', 9e6)]}
for k, L in PO.items():
    for i, (t, s, v) in enumerate(L):
        cm.append(dict(commit_id='%s-CO-%02d' % (k, i + 1), txn_date=t, month_end=mend(t), contract_id=k, source_type=s, currency='USD', amount_usd=round(v), amount_usd_eq=round(v)))
W('COST/fact_commitment.csv', cm)

fx = []
for k in ('K0', 'K5'):
    for me in sorted(acm[k]):
        if me < '2025-06-30': continue
        b = 0.3 * acm[k][me]; dlt = RND.uniform(-0.03, 0.015)
        fx.append(dict(month_end=me, contract_id=k, currency='IDR', usd_at_budget=round(b), usd_at_actual=round(b * (1 + dlt)), fx_variance_usd=round(-b * dlt)))
W('COST/fact_forex.csv', fx)

E = sum(EAC_CUT.values())
qra = []
for run, rd, a, b2, c1, c2 in (('QRA-2026-03', '2026-03-27', 25e6, 140e6, '2028-10-02', '2028-12-11'), ('QRA-2026-09', '2026-09-25', 60e6, 175e6, '2028-11-06', '2029-01-15')):
    for tgt, p, v, dte in (('PROJECT_COST', 'P50', E + a, ''), ('PROJECT_COST', 'P80', E + b2, ''), ('RFSU', 'P50', '', c1), ('RFSU', 'P80', '', c2)):
        qra.append(dict(qra_run_id=run, run_date=rd, target_ref=tgt, percentile=p, result_type='PERCENTILE', value_usd=round(v) if v != '' else '', value_date=dte))
W('CONTRACT/fact_qra.csv', qra)

# ---------------------------------------------------------------- K1 MH: weekly PMB (pv_mh_wk on the representative WP of each CA) and WP-level productivity
pvp = {c: sorted((r['month_end'], num(r['pv_usd_cum']) / (num(r['bac_usd']) or 1)) for r in rows) for c, rows in by_ca.items()}
for c in pvp:                                         # future PMB % from the time-phased budget
    run = pvp[c][-1][1] * (bac_ca.get(c) or 1)
    for r in sorted((x for x in bt if x['ca_id'] == c), key=lambda x: x['month_end']):
        run += num(r['pv_usd_month']); pvp[c].append((r['month_end'], run / (bac_ca.get(c) or 1)))
def pct_at(L, day):
    x = d(day)
    if day <= L[0][0]: return L[0][1] * max(0.0, 1 - (d(L[0][0]) - x).days / 30)
    for (a, va), (b, vb) in zip(L, L[1:]):
        if a < day <= b: return va + (vb - va) * (x - d(a)).days / ((d(b) - d(a)).days or 1)
    return L[-1][1]
agg = collections.defaultdict(float)
for r in pvw: r['pv_mh_wk'] = ''
allwk = sorted({r['week_ending'] for r in pvw})
for c in BAC_MH:
    prev = 0.0
    for wk in allwk:
        v = BAC_MH[c] * min(1.0, pct_at(pvp[c], wk)); inc = v - prev
        if inc > 0.05: agg[(REP[c], wk)] += inc; prev = v
have = set()
for r in pvw:
    key = (r['wp_id'], r['week_ending'])
    if key in agg: r['pv_mh_wk'] = round(agg[key], 1); have.add(key)
for (w_, wk), v in sorted(agg.items()):
    if (w_, wk) not in have: pvw.append(dict(wp_id=w_, contract_id='K1', week_ending=wk, budget_version='PMB-0', pv_usd_wk=0, pv_mh_wk=round(v, 1)))
W('SCHEDULE/fact_pv_weekly.csv', pvw, ['wp_id', 'contract_id', 'week_ending', 'budget_version', 'pv_usd_wk', 'pv_mh_wk'])

pr = R('EXECUTION/fact_productivity.csv')
for r in pr: r.update(wp_id='', earned_mh_wk='', actual_mh_wk='', earned_mh_cum='')
evp = {c: sorted((r['month_end'], num(r['ev_usd_cum']) / (num(r['bac_usd']) or 1)) for r in rows) for c, rows in by_ca.items()}
def ev_at(c, day):                                   # EV % interpolated between month ends, extrapolated after the cost cut-off
    L = evp[c]; x = d(day)
    if day <= L[0][0]: return L[0][1] * max(0.0, 1 - (d(L[0][0]) - x).days / 30)
    for (a, va), (b, vb) in zip(L, L[1:]):
        if a < day <= b: return va + (vb - va) * (x - d(a)).days / ((d(b) - d(a)).days or 1)
    a, va = L[-2]; b, vb = L[-1]; return min(1.0, vb + (vb - va) * (x - d(b)).days / ((d(b) - d(a)).days or 1))
weeks = sorted({r['week_ending'] for r in pvw if r['week_ending'] <= DD and r['week_ending'] >= '2024-09-06'})
for c in sorted(BAC_MH):
    ph = c[-1]; e0 = a0 = 0.0
    for wk in weeks:
        pi = {'E': 0.97, 'P': 1.0}.get(ph, 0.95 if wk < '2026-03-20' else (0.80 + 0.03 * ((d(wk) - d('2026-03-20')).days / 245)))
        pi *= 1 + RND.uniform(-0.03, 0.03)
        e = BAC_MH[c] * ev_at(c, wk)
        de = max(0.0, e - e0); da = de / pi
        if de <= 0 and e0 == 0: continue
        e0 += de; a0 += da
        pr.append(dict(week_ending=wk, contract_id='K1', wp_id=REP[c], earned_mh_4wk='', actual_mh_4wk='', actual_mh_cum=round(a0, 1), earned_mh_wk=round(de, 1), actual_mh_wk=round(da, 1), earned_mh_cum=round(e0, 1)))
W('EXECUTION/fact_productivity.csv', pr, ['week_ending', 'contract_id', 'wp_id', 'earned_mh_4wk', 'actual_mh_4wk', 'actual_mh_cum', 'earned_mh_wk', 'actual_mh_wk', 'earned_mh_cum'])

LOC = {'K0': {}, 'K1': {'ENG': 'HOME-OFFICE', 'MAR': 'OFFSHORE'}, 'K2': {'ENG': 'HOME-OFFICE', 'MAR': 'OFFSHORE'}, 'K3': {'ENG': 'HOME-OFFICE', 'MAR': 'OFFSHORE'},
       'K4': {'ENG': 'HOME-OFFICE'}, 'K5': {'ENG': 'HOME-OFFICE', 'SUP': 'SHORE-BASE'}}
DEF = {'K0': 'HOME-OFFICE', 'K1': 'YARD', 'K2': 'YARD', 'K3': 'ONSHORE', 'K4': 'ONSHORE', 'K5': 'OFFSHORE'}
mp = R('EXECUTION/fact_manpower.csv')
for r in mp: r['location_code'] = LOC[r['contract_id']].get(r['trade_code'], DEF[r['contract_id']])
W('EXECUTION/fact_manpower.csv', mp)

# milestone forecast history: the HIST partition holds float only – fill early / actual finish so that the net slip grows
# from 0 at the baseline to the current update (previous update 5 d less), consistent with UP2026_11
snap = {s['snapshot_id']: s for s in R('SCHEDULE/dim_snapshot.csv')}
cur = {r['activity_id']: r for r in R('SCHEDULE/fact_schedule_snapshot__UP2026_11.csv')}
hist = R('SCHEDULE/fact_schedule_snapshot__HIST.csv')
for r in hist:
    s = snap.get(r['snapshot_id']) or {}; c = cur.get(r['activity_id'])
    if not c or s.get('snapshot_type') != 'UPDATE': continue
    dd_s = s['data_date']; bl = r['bl_finish'] or c['bl_finish']
    af = c['actual_finish']
    if af and af <= dd_s: r['actual_start'] = r['actual_finish'] = af; continue
    fc_now = c['actual_finish'] or c['early_finish']
    if not (bl and fc_now): continue
    slip = (d(fc_now) - d(bl)).days
    t0 = d(snap.get(r['contract_id'] + '-BL0', {}).get('data_date', '2024-08-15')); t1 = d('2026-11-20')
    frac = max(0.0, min(1.0, ((d(dd_s) - t0).days) / ((t1 - t0).days or 1)))
    sl = round(slip * frac ** 1.6) if dd_s < '2026-10-01' else slip - 5
    r['early_finish'] = add(bl, max(0, sl) if slip >= 0 else sl)
W('SCHEDULE/fact_schedule_snapshot__HIST.csv', hist)

mo = []
VES = [('RIG-01', 'K5', '2025-10-01', '2026-12-31', 140, 8), ('DSV-01', 'K2', '2026-04-01', '2026-12-31', 110, 10), ('PLV-02', 'K3', '2026-05-15', '2026-09-30', 260, 20)]
day = d('2025-11-01')
while iso(day) <= DD:
    for v, k, a, b, m_, s in VES:
        if a <= iso(day) <= b: mo.append(dict(op_date=iso(day), vessel_id=v, contract_id=k, pob=max(0, round(RND.gauss(m_, s)))))
    day += dt.timedelta(days=1)
W('EXECUTION/fact_marine_ops.csv', mo)
print('test dataset ready:', OUT, '| IPC lines', len(ipc), '| cash flow rows', len(cf), '| K1 productivity rows', sum(1 for r in pr if r['wp_id']), '| POB rows', len(mo))
