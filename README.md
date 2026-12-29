# Fieldwise

**Plan field sales visits on a map: who your customers are, where the gaps are, and what to do next at each account.**

Fieldwise maps the organisations in a sales territory and shows which are your customers, which products they have, which are merging, and a suggested next action for each, with the reason. It was built to help a field sales team decide which organisations to visit, and what to say when they get there.

This version is set up for the NHS: it maps NHS trusts and health boards across England, Wales and Scotland, grouped by region, county and Integrated Care Board (ICB). That is the worked example throughout this README.

It runs entirely in the browser. There is no server, no account and no network call: `npm run build` produces a single HTML file that works when you double-click it, even offline.

The repository includes invented sample data, so you can see it working straight away, and documents the data format, so you can swap in your own.

![The map with the sample data](docs/screenshot.png)

## The problem

A company that sells software to the NHS has roughly 250 possible customer organisations: about 200 trusts in England plus the health boards in Wales and Scotland. Customer records usually sit in a spreadsheet or CRM, one row per account. That makes it hard to answer the questions a field team actually asks:

- Where are our customers, and where are the gaps, by region, county or Integrated Care Board (ICB)?
- Which customers have only one of our two product families?
- Which trusts are merging? A merger forces a decision about shared systems, and that is the best time to visit.
- For any one trust, what should we do next, and why?

This tool puts all of that on one map, and answers the last question with ten fixed rules.

## Run it

You need [Node.js](https://nodejs.org) 18 or later. Nothing else.

```bash
git clone https://github.com/sneharaj13/fieldwise.git
cd fieldwise
npm install
npm run dev          # opens on http://localhost:5173
```

To make the single-file version:

```bash
npm run build        # writes build/index.html
```

Open `build/index.html` by double-clicking it. Everything (code, fonts, map outlines and data) is inside that one file, so you can email it or put it on any static host.

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the tests: each rule, the parsers, and both bundled datasets |
| `npm run check-data` | Loads a data folder through the app's own code and reports what it will show and what it will drop |
| `npm run lint` | Lints the code |
| `npm run sample-data` | Regenerates the invented sample data (needs Python 3 and `pip install openpyxl`) |

## What you see

- **Map.** One pin per organisation, coloured by coverage. In England you can shade by county, or by ICB (coloured by the share of trusts in the ICB that are customers). Wales and Scotland show pins only.
- **Filters.** Nation, region, county, ICB, coverage, trust type, product, sales channel, partner and distributor. A search box (⌘K) finds organisations, ICBs and regions.
- **Merger view.** The "Merger intel" switch recolours pins by merger stage, draws lines between trusts in the same merger group, and lists the groups with their seven signals.
- **Side panel.** Counts for the area you've selected. Click a pin to see its products, renewal dates, sales channel, and a **Next best action** box with the rule number, the facts that fired it, and why the rule exists.
- **Export.** Downloads the organisations that match the current filters as a CSV file.

## How it works

```
CSV files ──► parse and clean ──► coverage status ──┐
                                                     ├──► ten rules ──► next best action
merger_signals.json ──► match to trusts by name ──► merger stage
                                                     │
ICB / county outlines ──► join by ICB name ──────────┴──► map, filters, counts
```

1. **Parse and clean** ([src/data/parseTrustAppCsv.ts](src/data/parseTrustAppCsv.ts)). Each CSV row becomes one organisation. Headers can be in any case. Product abbreviations are expanded and duplicates removed. Rows with no name, no usable coordinates, or (in England) no ICB code are dropped; `npm run check-data` lists them with the reason.
2. **Coverage status** ([src/lib/meStatus.ts](src/lib/meStatus.ts)). The `me_status` column is used as written when it is one of the six known values. If it is blank or unknown, the status is worked out from which product columns are filled in.
3. **Merger stage** ([src/data/mergerData.ts](src/data/mergerData.ts), [src/lib/merger.ts](src/lib/merger.ts)). Merger rows are matched to trusts by name, ignoring case, punctuation, "&" versus "and", and a trailing "NHS Trust" or "NHS Foundation Trust". The status text then sets the stage:

   | Status text contains | Stage |
   |---|---|
   | COMPLETE, TRANSFER COMPLETE, NEW ENTITY | Already merged |
   | DE-ESCALATED, WATCH, PAUSED, ON HOLD | Paused |
   | anything else (GROUP LIVE, MERGER IN PROCESS, …) | Merging now |

4. **Rules** ([src/lib/suggest.ts](src/lib/suggest.ts)). See the next section.
5. **Map join** ([src/data/enrichIcbGeoJson.ts](src/data/enrichIcbGeoJson.ts)). ICB outlines are matched to trusts by ICB name, so clicking an outline selects that ICB's trusts.

## The ten rules

Every organisation gets exactly one next best action. The rules are checked in order and **the first one that matches wins**, so the order matters. "Customer" means any coverage status except *Not a customer*, so a lapsed or non-trust customer counts as a customer here.

The two product families are called **Identity** and **IT operations** on screen. In the data they are `AD` and `ME`.

| Rule | Fires when | Action | Why the rule exists |
|---|---|---|---|
| 1 | Status is Lapsed, or any product has expired | Win back | An expired licence has a date and a known contact, so it comes before everything else |
| 2 | Merging, not a customer | Offer planning help | Merging trusts must choose one staff sign-in system, and that choice is still open |
| 3 | Merging, customer | Support the join-up | The combined trust may keep or replace what is in use. Ask what it needs first |
| 4 | Merged, customer | Ask to share learning | It has been through a merger and can tell others what worked |
| 5 | Merged, not a customer | Offer a post-merger review | Separate staff directories often remain after the legal merger |
| 6 | Merger paused | Wait | No decision is due, so a visit wastes the trust's time |
| 7 | IT operations products only | Introduce identity products | They know the company but have no identity product |
| 8 | Identity products only | Introduce IT operations products | The same gap, the other way round |
| 9 | Both product families | Protect and deepen | Nothing obvious to add, so look after renewals |
| 10 | Not a customer, no merger | First contact | Nothing else to go on, so it comes last |

Things worth knowing:

- **Rule 1 also catches current customers.** A customer with one expired product gets "Win back" even if it is merging or has other live products. The facts line names the expired product, so you can see why.
- **Non-trust customers** (ICBs, commissioning support units, former CCGs) have no product family in the rules, so with no merger they fall through to rule 10. The facts line still says they are customers.
- **Rules 1 to 3** are the active working queue and are coloured in the warm "act" tone; 4 and 5 are amber; 6 to 10 are neutral.

The rules are tested one by one in [tests/rules.test.ts](tests/rules.test.ts).

## Use your own data

### 1. Make a data folder

Copy [examples/minimal/](examples/minimal/) somewhere and edit it. It is the smallest dataset the app accepts: 11 trusts, 3 merger groups and a settings file. Or copy [data/sample/](data/sample/) to start from the full format.

| File | Required | Holds |
|---|---|---|
| `trust_app_data.csv` | yes | NHS England trusts |
| `nhs_wales_trusts.csv` | no | Welsh health boards and trusts |
| `nhs_scotland_trusts.csv` | no | Scottish health boards |
| `non_trust_orgs_additions.csv` | no | England customers that aren't trusts: ICBs, CSUs, former CCGs |
| `merger_signals.json` | no | Merger groups and signals (see step 3) |
| `settings.json` | no | Snapshot date and the notice under the title |

The ICB, county and coastline outlines live separately, in [data/boundaries/](data/boundaries/) (see step 5).

### 2. Fill in the CSV columns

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
| `me_status` | coverage, rules | One of `AD + ME`, `AD only`, `ME only`, `Lapsed`, `Whitespace`, `Non-trust customer`. Blank or anything else: worked out from the products |
| `is_customer` | display | `Y`/`Yes`. Used only when status is worked out from products |
| `ad_products`, `me_products` | products, rules | Comma-separated. Identity products in `ad_products`, IT operations in `me_products` |
| `ad_product_count`, `me_product_count` | status | Used with the product lists when working out a blank status |
| `expired_products` | **rule 1** | Comma-separated product names. Any value here fires rule 1 |
| `expired_product_dates` | display | Free text, e.g. `Patch Scheduler expired 2026-03-31` |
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

### 3. Add merger data (optional)

Either write `merger_signals.json` by hand, like [examples/minimal/merger_signals.json](examples/minimal/merger_signals.json):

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

The spreadsheet needs a sheet called `All Trusts` with a header row starting with `Trust`. [data/sample/merger_signals.xlsx](data/sample/merger_signals.xlsx) shows the layout. The columns are: Trust, Region, Merger group, Score /12, Merger status, Urgency, Group CEO, Merger date, Latest intel, and the seven signals: Shared CEO, Provider collab, Regulator review (or CQC risk), Budget pressure (or Fin deficit), Board papers, ICB plan, Shared IT. Rows without a number in Score are skipped, so you can list every trust and score only those in a merger group.

The `trust` name must match a trust's `official_name`, give or take case, punctuation, "&" and the "NHS (Foundation) Trust" ending. `npm run check-data` lists merger rows that match no trust.

### 4. Set the snapshot date

`settings.json`:

```json
{ "snapshotDate": "2026-12-01", "notice": "" }
```

`snapshotDate` is the date your data describes. Renewal countdowns count from it, and it is shown under the title. Without it, today's date is used. `notice` is an optional line shown under the title, highlighted; the sample uses it to say the data is invented.

### 5. Check and build

```bash
DATA_DIR=path/to/my-data npm run check-data
DATA_DIR=path/to/my-data npm run dev        # or npm run build
```

`check-data` loads your folder through the same code the app uses and reports rows dropped and why, statuses worked out from products, `is_customer` values that disagree with the status, totals by nation, product names that aren't in the abbreviation table, ICB and county names that match no outline, merger rows that match no trust, and how many organisations each rule fires for.

**ICB outlines.** The bundled ICB outline file has the real April 2026 ICB shapes with invented names. If your data uses the real ICB names, download the official file, [Integrated Care Boards (April 2026) Boundaries EN BSC](https://ckan.publishing.service.gov.uk/dataset/integrated-care-boards-april-2026-boundaries-en-bsc) from the Office for National Statistics, as GeoJSON. Save it as `icb_boundaries_2026.geojson` in a folder with the other two outline files, and point `BOUNDARIES_DIR` at that folder. The app reads the `ICB26CD` and `ICB26NM` properties.

### 6. No coordinates? Geocode postcodes

```bash
python3 scripts/geocode_postcodes.py my-data/trust_app_data.csv my-data/trust_app_data.geocoded.csv
```

This sends the `hq_postcode` values (and nothing else) to [postcodes.io](https://postcodes.io), a free public UK postcode service, and fills in `lat` and `lng`. Every row needs a postcode it can find. Check the output, then rename it over the original.

### Products and family names

Product abbreviations live in [src/lib/productAbbreviations.ts](src/lib/productAbbreviations.ts): one table per family. Replace them with your own, or leave them empty to show names exactly as written. A product name that contains a comma is split into two products, so leave commas out of product names.

The on-screen family names ("Identity", "IT operations") are in [src/lib/coverage.ts](src/lib/coverage.ts) and [src/lib/suggest.ts](src/lib/suggest.ts).

## The sample data

Everything in [data/sample/](data/sample/) and [examples/minimal/](examples/minimal/) is invented: organisation, ICB and merger group names, codes, postcodes (they start with Q, V or X, which no UK postcode does), products, resellers, distributors, account teams and merger details. Any resemblance to a real organisation is a coincidence. Only the shapes of the outlines, and the real county and NHS region names, are real.

It was made by [scripts/make-sample-data.mjs](scripts/make-sample-data.mjs) with a fixed seed. It is deliberately messy, so that every clean-up path and every rule is exercised:

- a byte-order mark, Windows line endings, odd header case, blank lines, quoted fields with commas, quotes and line breaks
- three England rows the loader drops: no name, coordinates of `TBC`, no ICB code
- blank and invalid statuses (`ad+me`, `Prospect`) worked out from products, and `is_customer` values that contradict the status
- products as abbreviations in mixed case, repeated, with stray commas and `-`, plus one product not in the table
- the sales channel written several ways (`Direct; Reseller`, `reseller`, blank, …), trailing spaces in partner names, expiry dates written as `TBC` or `Mar 2028`
- Wales rows with `NHS Wales` or no nation; a Scotland file with no `nation` column at all
- non-trust rows with ONS-style codes, a name in capitals with double spaces, two former CCGs sharing one pin, and one row that repeats a trust's code
- a merger spreadsheet with a title row, a two-line header, names written with "&", in capitals, without "NHS Trust", or padded with spaces, rows with no score or `TBC`, and one row naming a trust that doesn't exist

`npm run sample-data` rebuilds it: the generator writes the organisations and the merger rows, [scripts/make_sample_merger_xlsx.py](scripts/make_sample_merger_xlsx.py) writes the rows as a spreadsheet, and [scripts/build_merger_signals.py](scripts/build_merger_signals.py) converts that to JSON, the same way you would convert your own. The shipped sample was generated with a private list of real sites passed in through `AVOID_POINTS`, so that no invented pin sits within 3 km of one; regenerating without that list moves about 17 pins.

## Project layout

```
data/
  sample/            invented sample data (the default DATA_DIR)
  boundaries/        county, ICB and UK coastline outlines (the default BOUNDARIES_DIR)
examples/minimal/    smallest working dataset, with hand-checked expected results
scripts/
  check-data.mjs                 report on a data folder, using the app's own code
  build_merger_signals.py        merger spreadsheet → merger_signals.json
  geocode_postcodes.py           postcodes → lat/lng via postcodes.io
  make-sample-data.mjs           invents the sample data
  make_sample_merger_xlsx.py     sample merger rows → spreadsheet
  sample-data.mjs                runs the three sample steps in order
src/
  App.tsx                        page, filters, selection
  components/                    map, filter bar, side panel, merger list, search
  data/                          loading, parsing, joins
  lib/                           rules, coverage, mergers, channels, labels
tests/                           rules, parsers, and both datasets
vite.config.ts                   DATA_DIR / BOUNDARIES_DIR and the single-file build
```

## Differences from the original tool

This is the public version of a tool first built inside a software company. The code, the logic and the ten rules are the original's. These parts depended on that company's systems and were removed or replaced:

| Original | Here | Why |
|---|---|---|
| Street map tiles from a commercial tile service | UK coastline drawn from a bundled outline | The tiles needed a private access key and an internet connection. The cost: no town or street names on the map |
| A job that pulled leads from the company's CRM | Removed | It needed the company's CRM credentials, and the app never read its output |
| Deployment to the company's hosting platform | `build/index.html`, a single file that runs anywhere | |
| One-off scripts that built the dataset from internal spreadsheets | Removed; the data format is documented above instead | Their inputs were internal files at fixed paths |
| Real customer data and product names | Invented sample data and products | |
| A data audit script with the real dataset's totals written into it | `npm run check-data`, which runs the same checks through the app's own code | The fixed totals would fail on any other data |
| Fetching data files at page load | Data bundled into the page at build time | A page opened by double-click cannot fetch files |
| An "Upload xlsx" button for merger data | Removed; use `build_merger_signals.py` | The spreadsheet library it used has known security advisories with no fix on npm |

Two small fixes were made along the way: `geocode_postcodes.py` now reads the app's own column names (`hq_postcode`, `official_name`), and `build_merger_signals.py` takes file paths as arguments.

## Limits

- No town or street names on the map, because there are no map tiles.
- Wales and Scotland show pins only, with no shaded areas.
- Merger rows match trusts by name. A spelling difference beyond case, punctuation, "&" and the "NHS Trust" ending means no match; `check-data` lists these.
- Product names can't contain commas.
- Data is baked in at build time, so changing the data means rebuilding (or reloading `npm run dev`).

## Data sources

- **ICB outlines:** shapes from Office for National Statistics, *Integrated Care Boards (April 2026) Boundaries EN BSC*, under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Contains OS data © Crown copyright and database right. Names and codes in this repository are invented.
- **UK coastline:** [Natural Earth](https://www.naturalearthdata.com), public domain.
- **Ceremonial county outlines:** carried over from the original tool; the source was not recorded.

## Licence

The code is released under the [MIT Licence](LICENSE). The boundary data keeps its own licence, listed under data sources above. The sample data is invented and free to use.
