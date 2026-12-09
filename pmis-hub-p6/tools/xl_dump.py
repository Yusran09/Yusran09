import sys
from openpyxl import load_workbook
wb = load_workbook(sys.argv[1]); n = int(sys.argv[3]) if len(sys.argv) > 3 else 30
for ws in wb.worksheets[: int(sys.argv[2]) if len(sys.argv) > 2 else 1]:
    print('##', ws.title)
    for row in ws.iter_rows(min_row=3, max_row=min(ws.max_row, 3 + n)):
        print(' | '.join('%s%s' % (c.value if c.value is not None else '', ('{' + c.fill.fgColor.rgb[2:] + '}') if c.fill.fill_type == 'solid' and c.fill.fgColor.rgb not in ('FFFAF8F4',) else '') for c in row)[:260])
