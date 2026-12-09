"""Every value the hub handed to the writer is in the file, unchanged (numbers, text, ISO dates as real dates, blanks)."""
import sys, json, pathlib, datetime, math
from openpyxl import load_workbook
tot = bad = 0
for j in sorted(pathlib.Path(sys.argv[1]).glob('*.json')):
    src = json.loads(j.read_text()); wb = load_workbook(j.with_suffix('.xlsx')); errs = []
    if src is None: print(j.stem, 'no capture'); continue
    if len(src) != len(wb.worksheets): errs.append('sheet count %d vs %d' % (len(src), len(wb.worksheets)))
    for sh, ws in zip(src, wb.worksheets):
        hdr = [c.value for c in ws[3]]
        if [str(x or '') for x in hdr] != [str(x or '') for x in sh['cols']]: errs.append('%s header %s' % (ws.title, hdr[:3]))
        for i, row in enumerate(sh['rows']):
            for k, v in enumerate(row):
                x = ws.cell(4 + i, k + 1).value; tot += 1
                if v is None or v == '' or (isinstance(v, float) and not math.isfinite(v)):
                    ok = x is None
                elif isinstance(v, bool):
                    ok = str(x) == str(v)
                elif isinstance(v, (int, float)):
                    ok = isinstance(x, (int, float)) and abs(x - v) <= 1e-9 * max(1, abs(v))
                elif isinstance(v, str) and len(v) == 10 and v[4] == '-' and v[7] == '-' and isinstance(x, datetime.datetime):
                    ok = x.date().isoformat() == v
                else:
                    ok = x == v
                if not ok:
                    errs.append('%s r%d c%d %r -> %r' % (ws.title, i, k, v, x))
        if ws.max_row < 3 + len(sh['rows']): errs.append('%s rows missing' % ws.title)
    bad += bool(errs)
    print('%-58s %s' % (j.stem, 'OK' if not errs else 'FAIL %d: %s' % (len(errs), errs[:3])))
print('cells compared:', tot, '| files with differences:', bad)
