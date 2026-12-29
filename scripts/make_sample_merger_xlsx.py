#!/usr/bin/env python3
"""Turn the generated merger rows (CSV) into the sample spreadsheet.

The spreadsheet has the layout build_merger_signals.py expects: a sheet named
"All Trusts", a title row, then a header row that starts with "Trust".

Usage: python3 scripts/make_sample_merger_xlsx.py <rows.csv> <output.xlsx>
Requires: openpyxl  (pip install openpyxl)
"""
import csv
import sys

try:
    import openpyxl
    from openpyxl.styles import Alignment, Font
except ImportError:
    sys.exit("openpyxl is required: pip install openpyxl")


def cell(value: str):
    v = value
    if v == "":
        return None
    try:
        return int(v)
    except ValueError:
        return v


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit("Usage: make_sample_merger_xlsx.py <rows.csv> <output.xlsx>")
    with open(sys.argv[1], encoding="utf-8", newline="") as f:
        rows = list(csv.reader(f))
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "All Trusts"
    ws.append(["Merger signals: invented sample data"])
    ws["A1"].font = Font(bold=True, size=13)
    ws.append([])
    ws.append(rows[0])
    for c in ws[3]:
        c.font = Font(bold=True)
        c.alignment = Alignment(wrap_text=True, vertical="top")
    for r in rows[1:]:
        ws.append([cell(v) for v in r])
    ws.column_dimensions["A"].width = 52
    ws.column_dimensions["C"].width = 30
    wb.save(sys.argv[2])
    print(f"Wrote {sys.argv[2]} ({len(rows) - 1} rows)")


if __name__ == "__main__":
    main()
