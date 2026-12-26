"""Test data of a project that has not filled in its site records yet: blocks, lifts, installation, tests, punch list, weights, hours and quantities have a heading and no rows.
The 3D page must say less then, not something wrong. For d3_act_site.py and d3_act_book.py.
usage: python3 -I d3_sparse.py <source dataset> <target dataset>"""
import pathlib, shutil, sys

SRC, DST = map(pathlib.Path, sys.argv[1:3])
EMPTY = 'fact_installation fact_block_status fact_lift fact_module_status fact_ndt fact_punch fact_completion fact_quantity fact_manhour fact_weight_report fact_marine_ops fact_eng_deliverable'.split()
if DST.exists(): sys.exit('the target folder exists already: choose a new one')
shutil.copytree(SRC, DST)
for p in sorted(DST.rglob('*.csv')):
    if p.stem in EMPTY: p.write_text(p.read_text(encoding='utf-8').splitlines(True)[0], encoding='utf-8'); print(p.relative_to(DST))
