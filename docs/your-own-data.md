# Use your own data

Fieldwise reads a folder of spreadsheets. Point it at yours, check what it makes of them, then build.

## 1. Make a data folder

Copy [examples/minimal/](../examples/minimal/) somewhere and edit it. It is the smallest dataset the app accepts: 11 trusts, 3 merger groups and a settings file. Or copy [data/sample/](../data/sample/) to start from the full format.

| File | Required | Holds |
|---|---|---|
| `trust_app_data.csv` | yes | NHS England trusts |
| `nhs_wales_trusts.csv` | no | Welsh health boards and trusts |
| `nhs_scotland_trusts.csv` | no | Scottish health boards |
| `non_trust_orgs_additions.csv` | no | England customers that aren't trusts: ICBs, CSUs, former CCGs |
| `merger_signals.json` | no | Merger groups and signals (see step 3) |
| `settings.json` | no | Snapshot date and the notice under the title |

The ICB, county and coastline outlines live separately, in [data/boundaries/](../data/boundaries/) (see step 5).

## 2. Fill in the CSV columns

All four CSV files use the same columns, in any order and any header case. Columns you leave out are treated as blank.

| Column | Needed for | Notes |
|---|---|---|
| `official_name` | **required** | Rows without a name are dropped |
| `lat`, `lng` | **required** | Decimal degrees. Rows without them are dropped. No coordinates? See step 6 |
| `icb_code` | **required in England** | Any code you like, used to group trusts by ICB. England rows without one are dropped |
| `icb_name` | ICB view | Must match the `ICB26NM` name in the ICB outline file, ignoring case and extra spaces |
| `ods_code` | ID | Your unique ID for the organisation. If blank, one is made from the name |
| `nation` | Wales/Scotland files | `England`, `Wales`, `Scotland` or `NHS Wales` etc. If missing, the file's own nation is used |
| `nhs_region` | filters | e.g. `North West`. Wales and Scotland have their own regions |
| `ceremonial_county` | county view | Must match a `county` name in the county outline file |
| `trust_type` | Type filter | e.g. `Acute - Teaching`, `Community` |
| `coverage_status` | coverage, rules | One of `Both`, `Identity only`, `IT ops only`, `Lapsed`, `Whitespace`, `Non-trust customer`. Blank or anything else: worked out from the products |
| `is_customer` | display | `Y`/`Yes`. Used only when status is worked out from products |
| `identity_products`, `it_ops_products` | products, rules | Comma-separated. Identity products in `identity_products`, IT operations in `it_ops_products` |
| `identity_product_count`, `it_ops_product_count` | status | Used with the product lists when working out a blank status |
| `expired_products` | **rule 1** | Comma-separated product names. Any value here fires rule 1 |
| `expired_product_dates` | display | Free text, e.g. `Stitchwork Updates expired 2026-03-31` |
| `earliest_expiry`, `latest_expiry` | renewals | `YYYY-MM-DD` shows as a date and a "renews soon" cue within 6 months of the snapshot date. Other text is shown as written |
| `purchase_type` | Channel filter | Text containing "direct" and/or "reseller" becomes Direct, Reseller or Mixed |
| `channel_type`, `reseller`, `distributor`, `kam` | side panel, filters | `reseller` drives the Partner filter, `distributor` the Distributor filter. `kam` is the account manager |
| `org_type` | non-trust file | `ICB`, `Former CCG`, `Former ICB`, `Sub-ICB reference`, `CSU`, … Two former CCGs at the same coordinates share one pin |
| `hq_postcode` | search, geocoding | |
| `coord_precision` | tooltip | `approx_postcode_district_centroid` adds "Approximate location" to the tooltip |
| `mapping_note` | side panel | Free text |
| `resellers`, `change_log` | CSV export only | |
| `partner_icbs`, `partner_icb_count`, `total_products` | not shown | Read but not displayed |

In the non-trust file, an `icb_code` starting with `E54` (the official ONS code style) is replaced by the trust ICB code with the same `icb_name`.

## 3. Add merger data (optional)

Either write `merger_signals.json` by hand, like [examples/minimal/merger_signals.json](../examples/minimal/merger_signals.json):

```json
{
  "generated_at": "2026-12-01T00:00:00+00:00",
  "max_score": 12,
  "trusts": [
    { "trust": "Example North Community NHS Trust", "mergerGroup": "Example North Group",
      "status": "MERGER IN PROCESS", "score": 9,
      "signals": { "sharedCEO": "YES", "collab": "YES", "cqc": "No", "fin": "Partial",
                   "board": "YES", "icb": "Partial", "it": "No" } }
  ]
}
```

Or keep it in a spreadsheet and convert it:

```bash
pip install openpyxl
python3 scripts/build_merger_signals.py my-mergers.xlsx my-data/merger_signals.json
```

The spreadsheet needs a sheet called `All Trusts` with a header row starting with `Trust`. [data/sample/merger_signals.xlsx](../data/sample/merger_signals.xlsx) shows the layout. The columns are: Trust, Region, Merger group, Score /12, Merger status, Urgency, Group CEO, Merger date, Latest intel, and the seven signals: Shared CEO, Provider collab, Regulator review (or CQC risk), Budget pressure (or Fin deficit), Board papers, ICB plan, Shared IT. Rows without a number in Score are skipped, so you can list every trust and score only those in a merger group.

The `trust` name must match a trust's `official_name`, give or take case, punctuation, "&" and the "NHS (Foundation) Trust" ending. `npm run check-data` lists merger rows that match no trust.

## 4. Set the snapshot date

`settings.json`:

```json
{ "snapshotDate": "2026-12-01", "notice": "" }
```

`snapshotDate` is the date your data describes. Renewal countdowns count from it, and it is shown under the title. Without it, today's date is used. `notice` is an optional line shown under the title, highlighted; the sample uses it to say the data is invented.

## 5. Check and build

```bash
DATA_DIR=path/to/my-data npm run check-data
DATA_DIR=path/to/my-data npm run dev        # or npm run build
```

`check-data` loads your folder through the same code the app uses and reports rows dropped and why, statuses worked out from products, `is_customer` values that disagree with the status, totals by nation, product names that aren't in the abbreviation table, ICB and county names that match no outline, merger rows that match no trust, and how many organisations each rule fires for.

**ICB outlines.** The bundled ICB outline file has the real April 2026 ICB shapes with invented names. If your data uses the real ICB names, download the official file, [Integrated Care Boards (April 2026) Boundaries EN BSC](https://ckan.publishing.service.gov.uk/dataset/integrated-care-boards-april-2026-boundaries-en-bsc) from the Office for National Statistics, as GeoJSON. Save it as `icb_boundaries_2026.geojson` in a folder with the other two outline files, and point `BOUNDARIES_DIR` at that folder. The app reads the `ICB26CD` and `ICB26NM` properties.

## 6. No coordinates? Geocode postcodes

```bash
python3 scripts/geocode_postcodes.py my-data/trust_app_data.csv my-data/trust_app_data.geocoded.csv
```

This sends the `hq_postcode` values (and nothing else) to [postcodes.io](https://postcodes.io), a free public UK postcode service, and fills in `lat` and `lng`. Every row needs a postcode it can find. Check the output, then rename it over the original.

## Products and family names

Product abbreviations live in [src/lib/productAbbreviations.ts](../src/lib/productAbbreviations.ts): one table per family. Replace them with your own, or leave them empty to show names exactly as written. A product name that contains a comma is split into two products, so leave commas out of product names.

The on-screen family names ("Identity", "IT operations") are in [src/lib/coverage.ts](../src/lib/coverage.ts) and [src/lib/suggest.ts](../src/lib/suggest.ts).
