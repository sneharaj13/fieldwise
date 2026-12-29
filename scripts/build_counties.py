#!/usr/bin/env python3
"""Builds data/boundaries/ceremonial_counties_england.geojson from council boundaries.

The council and ward outlines come from https://github.com/martinjc/UK-GeoJSON, which
converted them from Office for National Statistics and Ordnance Survey open data.
Each ceremonial county is the councils inside it, joined together. One council,
Stockton-on-Tees, sits in two counties, split by the River Tees, so it is joined ward by ward.

Usage:
    pip install "shapely>=2.1"
    git clone --depth 1 https://github.com/martinjc/UK-GeoJSON
    python3 scripts/build_counties.py UK-GeoJSON
"""
import json
import sys
from pathlib import Path

import shapely
from shapely.geometry import mapping, shape

OUT = Path(__file__).resolve().parent.parent / 'data/boundaries/ceremonial_counties_england.geojson'


def codes(prefix, *ranges):
    """codes('E07', (4, 7)) -> E07000004 ... E07000007"""
    return [f'{prefix}{n:06d}' for lo, hi in ranges for n in range(lo, hi + 1)]


def unitary(*numbers):
    return [f'E06{n:06d}' for n in numbers]


# Council codes (as at December 2013) in each ceremonial county.
COUNTIES = {
    'Bedfordshire': unitary(32, 55, 56),
    'Berkshire': unitary(36, 37, 38, 39, 40, 41),
    'Bristol': unitary(23),
    'Buckinghamshire': unitary(42) + codes('E07', (4, 7)),
    'Cambridgeshire': unitary(31) + codes('E07', (8, 12)),
    'Cheshire': unitary(6, 7, 49, 50),
    'Cornwall': unitary(52, 53),
    'County Durham': unitary(1, 5, 47),
    'Cumbria': codes('E07', (26, 31)),
    'Derbyshire': unitary(15) + codes('E07', (32, 39)),
    'Devon': unitary(26, 27) + codes('E07', (40, 47)),
    'Dorset': unitary(28, 29) + codes('E07', (48, 53)),
    'East Riding of Yorkshire': unitary(10, 11),
    'East Sussex': unitary(43) + codes('E07', (61, 65)),
    'Essex': unitary(33, 34) + codes('E07', (66, 77)),
    'Gloucestershire': unitary(25) + codes('E07', (78, 83)),
    'Greater London': codes('E09', (1, 33)),
    'Greater Manchester': codes('E08', (1, 10)),
    'Hampshire': unitary(44, 45) + codes('E07', (84, 94)),
    'Herefordshire': unitary(19),
    'Hertfordshire': codes('E07', (95, 103), (240, 243)),
    'Isle of Wight': unitary(46),
    'Kent': unitary(35) + codes('E07', (105, 116)),
    'Lancashire': unitary(8, 9) + codes('E07', (117, 128)),
    'Leicestershire': unitary(16) + codes('E07', (129, 135)),
    'Lincolnshire': unitary(12, 13) + codes('E07', (136, 142)),
    'Merseyside': codes('E08', (11, 15)),
    'Norfolk': codes('E07', (143, 149)),
    'North Yorkshire': unitary(2, 3, 14) + codes('E07', (163, 169)),
    'Northamptonshire': codes('E07', (150, 156)),
    'Northumberland': unitary(57),
    'Nottinghamshire': unitary(18) + codes('E07', (170, 176)),
    'Oxfordshire': codes('E07', (177, 181)),
    'Rutland': unitary(17),
    'Shropshire': unitary(20, 51),
    'Somerset': unitary(22, 24) + codes('E07', (187, 191)),
    'South Yorkshire': codes('E08', (16, 19)),
    'Staffordshire': unitary(21) + codes('E07', (192, 199)),
    'Suffolk': codes('E07', (200, 206)),
    'Surrey': codes('E07', (207, 217)),
    'Tyne and Wear': codes('E08', (21, 24), (37, 37)),
    'Warwickshire': codes('E07', (218, 222)),
    'West Midlands': codes('E08', (25, 31)),
    'West Sussex': codes('E07', (223, 229)),
    'West Yorkshire': codes('E08', (32, 36)),
    'Wiltshire': unitary(30, 54),
    'Worcestershire': codes('E07', (234, 239)),
}
STOCKTON = 'E06000004'
SOUTH_OF_THE_TEES = {'Ingleby Barwick East', 'Ingleby Barwick West', 'Mandale and Victoria',
                     'Stainsby Hill', 'Village', 'Yarm'}


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))['features']


def main():
    source = Path(sys.argv[1]) if len(sys.argv) == 2 else None
    if not source:
        sys.exit(__doc__)
    councils = {f['properties']['LAD13CD']: shapely.make_valid(shape(f['geometry']))
                for f in load(source / 'json/administrative/eng/lad.json')}
    wards = load(source / f'json/electoral/eng/wards_by_lad/{STOCKTON}.json')

    used, outlines = {STOCKTON}, {}
    for county, members in COUNTIES.items():
        present = [c for c in members if c in councils]  # some ranges skip a retired code
        used.update(present)
        parts = [councils[c] for c in present]
        if county in ('County Durham', 'North Yorkshire'):
            south = county == 'North Yorkshire'
            parts += [shapely.make_valid(shape(w['geometry'])) for w in wards
                      if (w['properties']['WD13NM'] in SOUTH_OF_THE_TEES) == south]
        outlines[county] = shapely.union_all(parts, grid_size=0.00001)
    missing = set(councils) - used
    if missing:
        sys.exit(f'Councils in no county: {sorted(missing)}')

    names = list(outlines)
    # Simplify every county together, so neighbours still share the same border.
    simple = shapely.coverage_simplify([outlines[n] for n in names], 0.004)
    features = []
    for name, geometry in zip(names, simple):
        polygons = [p for p in shapely.get_parts(geometry) if p.geom_type == 'Polygon']
        largest = max(p.area for p in polygons)
        keep = [p for p in polygons if p.area == largest or p.area > 0.0004]
        rounded = shapely.set_precision(shapely.MultiPolygon(keep), 0.0001)
        features.append({'type': 'Feature', 'properties': {'county': name}, 'geometry': mapping(rounded)})
    OUT.write_text(json.dumps({'type': 'FeatureCollection', 'features': features}, separators=(',', ':')), encoding='utf-8')
    print(f'{len(features)} counties, {OUT.stat().st_size // 1024} KB: {OUT}')


if __name__ == '__main__':
    main()
