# How it's built

```
CSV files ──► parse and clean ──► customer status ──┐
                                                     ├──► ten rules ──► one suggestion
merger_signals.json ──► match to trusts by name ──► merger stage
                                                     │
ICB / county outlines ──► join by name ──────────────┴──► map, filters, counts
```

1. **Parse and clean** ([src/data/parseTrustAppCsv.ts](../src/data/parseTrustAppCsv.ts)). Each CSV row becomes one organisation. Rows with no name, no usable coordinates, or (in England) no ICB code are dropped. An ICB, or Integrated Care Board, is the NHS body that plans care for an area.
2. **Match mergers** ([src/data/mergerData.ts](../src/data/mergerData.ts)). Merger rows are matched to trusts by name, ignoring case, punctuation, "&" versus "and", and a trailing "NHS Trust" or "NHS Foundation Trust".
3. **Decide** ([src/lib/suggest.ts](../src/lib/suggest.ts)). Customer status plus merger stage go through [the ten rules](rules.md).
4. **Draw** ([src/components/UkLeafletMap.tsx](../src/components/UkLeafletMap.tsx)). ICB outlines are matched to trusts by ICB name, so clicking an outline selects that area's trusts.

## Why one file

The data, fonts and outlines are bundled in when you build, because a page opened by double-click isn't allowed to fetch files. It also means you can email it. The cost is that changing the data means building again.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs it at http://localhost:5173 |
| `npm run build` | Writes the single file, `build/index.html` |
| `npm run demo` | Builds with the sample data and copies the page to `docs/index.html`, the live demo |
| `npm test` | Runs the tests |
| `npm run check-data` | Reports what a data folder will show and what it will drop |
| `npm run lint` | Lints the code |
| `npm run sample-data` | Regenerates the made-up data. Needs Python 3 and `pip install openpyxl` |

## Where things are

```
data/sample/         made-up sample data, the default
data/boundaries/     county, ICB and coastline outlines
examples/minimal/    the smallest dataset that works, with hand-checked results
scripts/             data checks, converters, and the sample data and county outline builders
src/components/      map, filters, side panel, merger list, search
src/data/            loading, parsing and joins
src/lib/             rules, status, mergers, channels, labels
tests/               rules, parsers and both datasets
```

## The sample data

Everything in [data/sample/](../data/sample/) and [examples/minimal/](../examples/minimal/) is invented: organisation, ICB and merger group names, codes, postcodes (they start with Q, V or X, which no UK postcode does), products, resellers, distributors, account teams and merger details. Any resemblance to a real organisation is a coincidence. Only the shapes of the outlines, and the real county and NHS region names, are real.

It was made by [scripts/make-sample-data.mjs](../scripts/make-sample-data.mjs) with a fixed seed. It is deliberately messy, so that every clean-up path and every rule is exercised:

- a byte-order mark, Windows line endings, odd header case, blank lines, quoted fields with commas, quotes and line breaks
- three England rows the loader drops: no name, coordinates of `TBC`, no ICB code
- blank and invalid statuses (`identity+it ops`, `Prospect`) worked out from products, and `is_customer` values that contradict the status
- products as abbreviations in mixed case, repeated, with stray commas and `-`, plus one product not in the table
- the sales channel written several ways (`Direct; Reseller`, `reseller`, blank, …), trailing spaces in partner names, expiry dates written as `TBC` or `Mar 2028`
- Wales rows with `NHS Wales` or no nation; a Scotland file with no `nation` column at all
- non-trust rows with ONS-style codes, a name in capitals with double spaces, two former CCGs sharing one pin, and one row that repeats a trust's code
- a merger spreadsheet with a title row, a two-line header, names written with "&", in capitals, without "NHS Trust", or padded with spaces, rows with no score or `TBC`, and one row naming a trust that doesn't exist

`npm run sample-data` rebuilds it: the generator writes the organisations and the merger rows, [scripts/make_sample_merger_xlsx.py](../scripts/make_sample_merger_xlsx.py) writes the rows as a spreadsheet, and [scripts/build_merger_signals.py](../scripts/build_merger_signals.py) converts that to JSON, the same way you would convert your own. The shipped sample was made with the real hospital locations passed in through `AVOID_POINTS`, so no invented pin sits within 3 km of a real hospital. Regenerating without that list moves a few pins.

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

## What it doesn't do

- It doesn't plan a route or rank visits against each other.
- There are no town or street names, because there are no map tiles.
- Wales and Scotland show pins only, with no shaded areas.
- A merger row with a spelling difference beyond the ones above won't match. `check-data` lists these.
- Product names can't contain commas.

## Where the outlines come from

- **ICBs:** shapes from the Office for National Statistics, *Integrated Care Boards (April 2026) Boundaries EN BSC*, under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The names and codes here are made up.
- **Counties:** built by [scripts/build_counties.py](../scripts/build_counties.py), which joins up the council outlines in [UK-GeoJSON](https://github.com/martinjc/UK-GeoJSON) by Martin Chorley ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), converted from Office for National Statistics and Ordnance Survey open data (Open Government Licence and OS OpenData Licence). Joined, simplified and rounded for this project.
- **Coastline:** [Natural Earth](https://www.naturalearthdata.com), public domain.

Contains National Statistics data © Crown copyright and database right 2016 and 2026. Contains Ordnance Survey data © Crown copyright and database right 2014, 2016 and 2026.
