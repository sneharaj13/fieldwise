#!/usr/bin/env python3
"""Convert the curated merger-signals spreadsheet into the app's data file.

Manual refresh path for the (static) merger-intelligence layer:

    1. Edit your merger spreadsheet (the "All Trusts" sheet).
    2. Run   python3 scripts/build_merger_signals.py [input.xlsx] [output.json]
       Defaults: data/sample/merger_signals.xlsx -> data/sample/merger_signals.json
    3. Rebuild or reload the app; it reads the regenerated merger_signals.json.

Only rows that carry a numeric merger score are emitted (trusts in a merger
group). Everything else on the map stays unaffected.

Requires: openpyxl  (pip install openpyxl)
"""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

try:
    import openpyxl
except ImportError:
    sys.exit("openpyxl is required: pip install openpyxl")

ROOT = Path(__file__).resolve().parent.parent
XLSX = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "data" / "sample" / "merger_signals.xlsx"
OUT = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else XLSX.with_name("merger_signals.json")
SHEET = "All Trusts"
MAX_SCORE = 12

# Spreadsheet header label (whitespace/newlines normalised) -> output key.
COLUMN_KEYS = {
    "trust": "trust",
    "region": "region",
    "merger group": "mergerGroup",
    "score /12": "score",
    "merger status": "status",
    "urgency": "urgencyText",
    "group ceo": "groupCEO",
    "merger date": "mergerDate",
    "latest intel": "latestIntel",
}
# The seven merger signals -> output signal keys.
SIGNAL_KEYS = {
    "shared ceo": "sharedCEO",
    "provider collab": "collab",
    "cqc risk": "cqc",
    "fin deficit": "fin",
    "board papers": "board",
    "icb plan": "icb",
    "shared it": "it",
}

# Other header labels accepted for the same signal.
SIGNAL_ALIASES = {
    "regulator review": "cqc risk",
    "budget pressure": "fin deficit",
}


def norm(value: object) -> str:
    """Normalise a header cell: collapse newlines/whitespace, lowercase."""
    if value is None:
        return ""
    return re.sub(r"\s+", " ", str(value)).strip().lower()


def clean(value: object) -> str:
    if value is None:
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()


def find_header_row(rows: list[tuple]) -> int:
    """The header row is the one whose first cell is exactly 'Trust'."""
    for idx, row in enumerate(rows):
        if norm(row[0]) == "trust" and any(norm(c) == "merger group" for c in row):
            return idx
    raise SystemExit(f"Could not find a header row in sheet '{SHEET}'.")


def main() -> None:
    if not XLSX.exists():
        sys.exit(f"Source spreadsheet not found: {XLSX}")

    wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)
    if SHEET not in wb.sheetnames:
        sys.exit(f"Sheet '{SHEET}' not found. Sheets: {wb.sheetnames}")
    ws = wb[SHEET]
    rows = list(ws.iter_rows(values_only=True))

    header_idx = find_header_row(rows)
    header = [SIGNAL_ALIASES.get(norm(c), norm(c)) for c in rows[header_idx]]

    def col(label: str) -> int:
        return header.index(label) if label in header else -1

    field_idx = {key: col(label) for label, key in COLUMN_KEYS.items()}
    signal_idx = {key: col(label) for label, key in SIGNAL_KEYS.items()}

    missing = [k for k, v in field_idx.items() if v < 0] + [
        k for k, v in signal_idx.items() if v < 0
    ]
    if missing:
        sys.exit(f"Missing expected columns in sheet: {missing}\nSaw: {header}")

    trusts = []
    for row in rows[header_idx + 1 :]:
        if not row or not clean(row[field_idx["trust"]]):
            continue
        raw_score = row[field_idx["score"]]
        try:
            score = int(round(float(raw_score)))
        except (TypeError, ValueError):
            continue  # rows without a numeric score aren't in a merger group

        record = {
            key: clean(row[idx]) for key, idx in field_idx.items() if key != "score"
        }
        record["score"] = score
        record["signals"] = {
            key: clean(row[idx]) for key, idx in signal_idx.items()
        }
        trusts.append(record)

    trusts.sort(key=lambda r: (-r["score"], r["trust"]))

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source": f"{XLSX.name} / {SHEET}",
        "max_score": MAX_SCORE,
        "trust_count": len(trusts),
        "trusts": trusts,
    }
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")

    groups = sorted({r["mergerGroup"] for r in trusts if r["mergerGroup"]})
    print(f"Wrote {OUT}")
    print(f"  {len(trusts)} trusts with a merger score across {len(groups)} groups")
    print(f"  generated_at = {payload['generated_at']}")


if __name__ == "__main__":
    main()
