"""Test data of a project in which nothing is late: every open activity, order, block, lift and document stands on its baseline date,
and what the baseline had finished by the data date is finished. For the tests of the views that look for delay.
usage: python3 -I d3_ontime.py <source dataset> <target dataset>"""
import csv, datetime as dt, json, pathlib, shutil, sys

SRC, DST = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
if DST.exists(): sys.exit('the target folder exists already: choose a new one')
shutil.copytree(SRC, DST); DD = json.loads((DST / 'meta.json').read_text(encoding='utf-8'))['data_date'][:10]


def each(p, f):
    with open(DST / p, encoding='utf-8', newline='') as h: rows = list(csv.DictReader(h))
    n = sum(1 for r in rows if f(r))
    with open(DST / p, 'w', encoding='utf-8', newline='') as h: w = csv.DictWriter(h, list(rows[0]), lineterminator='\n'); w.writeheader(); w.writerows(rows)
    print(p, n, 'of', len(rows))


def act(r):
    if r['actual_finish'] or not r['bl_finish']: return 0
    r['early_finish'] = r['bl_finish']; r['total_float_wd'] = str(max(0, int(float(r['total_float_wd'] or 0)))); r['is_critical'] = 'TRUE' if r['total_float_wd'] == '0' else 'FALSE'
    if r['bl_start'] and r['bl_start'][:10] <= DD: r['actual_start'] = r['actual_start'] or r['bl_start']
    r['early_start'] = r['actual_start'] or r['bl_start']
    if r['bl_finish'][:10] <= DD: r['actual_finish'] = r['bl_finish']; r['pct_complete'] = '1.0'; r['is_missed'] = 'FALSE'
    return 1


def step(bl, fc, done):
    def f(r):
        if r['actual_date'] or not r[bl]: return 0
        r[fc] = r[bl]
        if r[bl][:10] <= DD: r['actual_date'] = r[bl]; r.update({k: v(r) if callable(v) else v for k, v in done.items() if k in r})
        return 1
    return f


each('SCHEDULE/fact_schedule_snapshot__UP2026_11.csv', act)
each('EXECUTION/fact_procurement.csv', step('bl_date', 'forecast_date', {'status': 'DONE', 'pct_complete_step': '1'}))
each('EXECUTION/fact_installation.csv', step('bl_date', 'forecast_date', {'qty_done': lambda r: r['qty_total']}))
each('EXECUTION/fact_eng_deliverable.csv', step('bl_date', 'forecast_date', {}))
each('EXECUTION/fact_system_cert.csv', step('bl_date', 'forecast_date', {'status': 'ISSUED'}))
each('EXECUTION/fact_lift.csv', step('bl_date', 'plan_date', {'status': 'DONE'}))
with open(DST / 'MASTER/dim_block.csv', encoding='utf-8', newline='') as h: ER = {r['block_no']: r['bl_erection_date'] for r in csv.DictReader(h)}
with open(DST / 'MASTER/dim_roc_step.csv', encoding='utf-8', newline='') as h: LAST = [r['roc_step_id'] for r in csv.DictReader(h) if r['roc_set'] == 'HULBLK'][-1]


def block(r):
    if r['actual_date'] or not ER.get(r['block_no']): return 0
    r['forecast_date'] = min(r['forecast_date'] or '9', ER[r['block_no']])
    if r['forecast_date'][:10] <= DD: r['actual_date'] = r['forecast_date']
    return 1


def order(r):
    if r['ros_date'] and r['bl_delivery_date'] and r['ros_date'] < r['bl_delivery_date']: r['ros_date'] = r['bl_delivery_date']; return 1
    return 0


each('EXECUTION/fact_block_status.csv', block); each('EXECUTION/dim_po.csv', order)
