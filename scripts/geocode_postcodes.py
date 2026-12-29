#!/usr/bin/env python3
"""Fill lat/lng on trust rows from UK postcodes via postcodes.io.

Usage: python3 scripts/geocode_postcodes.py <input.csv> <output.csv>

Reads the postcode from `hq_postcode` (the app's column) or `postcode`, and
names rows by `official_name` or `trust_name` in error messages. Sends only the
postcodes to the free public postcodes.io API. Every row needs a postcode that
postcodes.io can find, or the script stops and lists the ones it couldn't.
"""
from __future__ import annotations

import csv
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

BATCH_SIZE = 100
API_URL = "https://api.postcodes.io/postcodes"


def normalize_postcode(postcode: str) -> str:
    return postcode.strip().upper().replace(" ", "")


def display_postcode(postcode: str) -> str:
    pc = normalize_postcode(postcode)
    if len(pc) > 3:
        return f"{pc[:-3]} {pc[-3:]}"
    return pc


def coords_from_api_result(result: dict) -> tuple[float, float]:
    return float(result["latitude"]), float(result["longitude"])


def single_lookup(postcode: str) -> tuple[float, float] | None:
    """Lookup one postcode; use terminated coords when the active code was retired."""
    url = f"https://api.postcodes.io/postcodes/{normalize_postcode(postcode)}"
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.load(resp)
    except urllib.error.HTTPError as err:
        if err.code != 404:
            raise
        data = json.load(err)

    if data.get("status") == 200 and data.get("result"):
        return coords_from_api_result(data["result"])
    terminated = data.get("terminated")
    if terminated:
        return coords_from_api_result(terminated)
    return None


def bulk_lookup(postcodes: list[str]) -> dict[str, tuple[float, float]]:
    """Return normalized postcode -> (lat, lng) for found postcodes."""
    payload = json.dumps({"postcodes": [display_postcode(p) for p in postcodes]}).encode("utf-8")
    req = urllib.request.Request(
        API_URL,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.load(resp)

    out: dict[str, tuple[float, float]] = {}
    for item, raw in zip(data.get("result", []), postcodes):
        key = normalize_postcode(raw)
        if item is None:
            continue
        result = item.get("result")
        if not result:
            continue
        out[key] = coords_from_api_result(result)

    for raw in postcodes:
        key = normalize_postcode(raw)
        if key in out:
            continue
        hit = single_lookup(raw)
        if hit:
            out[key] = hit
    return out


def existing_coords(row: dict) -> tuple[float, float] | None:
    try:
        lat = float((row.get("lat") or "").strip())
        lng = float((row.get("lng") or "").strip())
    except ValueError:
        return None
    return (lat, lng)


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit(f"Usage: {Path(sys.argv[0]).name} <input.csv> <output.csv>")

    in_path = Path(sys.argv[1])
    out_path = Path(sys.argv[2])
    if not in_path.is_file():
        raise SystemExit(f"Input not found: {in_path}")

    with open(in_path, encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise SystemExit("Input CSV has no data rows")

    fieldnames = list(rows[0].keys())
    # The app's CSVs call these hq_postcode and official_name.
    pc_col = "hq_postcode" if "hq_postcode" in fieldnames else "postcode"
    name_col = "official_name" if "official_name" in fieldnames else "trust_name"
    if pc_col not in fieldnames:
        raise SystemExit("Input CSV must include an hq_postcode or postcode column")
    for col in ("lat", "lng"):
        if col not in fieldnames:
            fieldnames.extend([col])

    unique_postcodes = sorted({r.get(pc_col, "").strip() for r in rows if r.get(pc_col, "").strip()})
    coords: dict[str, tuple[float, float]] = {}
    for i in range(0, len(unique_postcodes), BATCH_SIZE):
        batch = unique_postcodes[i : i + BATCH_SIZE]
        coords.update(bulk_lookup(batch))

    missing: list[str] = []
    updated = 0
    for row in rows:
        pc = row.get(pc_col, "").strip()
        if not pc:
            missing.append(row.get(name_col) or "(unnamed)")
            continue
        hit = coords.get(normalize_postcode(pc)) or existing_coords(row)
        if not hit:
            missing.append(f"{row.get(name_col, '?')} ({pc})")
            continue
        lat, lng = hit
        if row.get("lat") != str(lat) or row.get("lng") != str(lng):
            updated += 1
        row["lat"] = f"{lat:.6f}".rstrip("0").rstrip(".")
        row["lng"] = f"{lng:.6f}".rstrip("0").rstrip(".")

    if missing:
        raise SystemExit("Could not geocode:\n  " + "\n  ".join(missing))

    with open(out_path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)

    print(f"Wrote {out_path} ({len(rows)} rows, {updated} coordinates updated)")


if __name__ == "__main__":
    main()
