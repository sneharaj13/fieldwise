// Generates the invented sample data in data/sample/ and renames the ICB
// polygons in data/boundaries/icb_boundaries_2026.geojson.
//
// Everything here is made up: organisation names, codes, postcodes, products,
// resellers, account teams and merger groups. Only the shapes of the county,
// ICB and coastline boundaries are real public geography.
//
// The data is deliberately messy, so that every clean-up path in the parsers
// and every one of the ten rules gets exercised. Same seed, same output.
//
// Run with:  npm run sample-data
// (That also builds the sample merger spreadsheet and converts it to JSON.)
// Or on its own:  node scripts/make-sample-data.mjs <merger-sheet-out.csv>
//
// Optional: AVOID_POINTS=points.csv (columns lat,lng) moves any invented pin
// that lands within 3 km of one of those points. The shipped sample was made
// with the real hospital locations, so that no invented pin sits on a real
// hospital. Regenerating without that list moves a few pins.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLE = path.join(root, 'data/sample');
const BOUNDS = path.join(root, 'data/boundaries');
const mergerSheetOut = process.argv[2] ?? path.join(SAMPLE, 'merger_sheet_rows.csv');

// ---------- deterministic random numbers ----------
function mulberry32(start) {
  let seed = start;
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mainRand = mulberry32(20260630);
const nudgeRand = mulberry32(7); // separate stream, so nudging never changes anything else
let activeRand = mainRand;
const rand = () => activeRand();

// ---------- optional points to keep away from ----------
const avoid = process.env.AVOID_POINTS
  ? fs.readFileSync(process.env.AVOID_POINTS, 'utf8').trim().split(/\r?\n/).slice(1)
      .map((l) => l.split(',').map(Number)).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b))
  : [];
function km(lat1, lng1, lat2, lng2) {
  const r = Math.PI / 180;
  const h = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lng2 - lng1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
const tooClose = (lat, lng) => avoid.some(([a, b]) => km(lat, lng, a, b) < 3);
let nudged = 0;
/** Run a placement; if it lands too close to an avoided point, redo it from the separate stream. */
function placed(place) {
  const first = place();
  const [lat, lng] = Array.isArray(first) ? first : [first.lat, first.lng];
  if (!tooClose(lat, lng)) return first;
  nudged++;
  activeRand = nudgeRand;
  try {
    for (;;) {
      const p = place();
      const [la, ln] = Array.isArray(p) ? p : [p.lat, p.lng];
      if (!tooClose(la, ln)) return p;
    }
  } finally {
    activeRand = mainRand;
  }
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const chance = (p) => rand() < p;
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function weighted(entries) {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of entries) if ((r -= w) < 0) return v;
  return entries[entries.length - 1][0];
}

// ---------- geometry ----------
function ringContains(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function polygons(geom) {
  return geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
}
function contains(geom, lng, lat) {
  return polygons(geom).some(
    ([outer, ...holes]) => ringContains(outer, lng, lat) && !holes.some((h) => ringContains(h, lng, lat)),
  );
}
function bbox(geom) {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const poly of polygons(geom))
    for (const [x, y] of poly[0]) {
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    }
  return [minX, minY, maxX, maxY];
}
const round5 = (n) => Math.round(n * 1e5) / 1e5;

const counties = JSON.parse(fs.readFileSync(path.join(BOUNDS, 'ceremonial_counties_england.geojson'), 'utf8'));
const icbGeo = JSON.parse(fs.readFileSync(path.join(BOUNDS, 'icb_boundaries_2026.geojson'), 'utf8'));
const ukOutline = JSON.parse(fs.readFileSync(path.join(BOUNDS, 'uk_outline.geojson'), 'utf8'));
const onLand = (lng, lat) => ukOutline.features.some((f) => contains(f.geometry, lng, lat));
function countyAt(lng, lat) {
  return counties.features.find((f) => contains(f.geometry, lng, lat))?.properties.county ?? null;
}

/** A random point inside the ICB polygon that also falls in a county. */
function pointIn(feature) {
  const [minX, minY, maxX, maxY] = bbox(feature.geometry);
  for (let i = 0; i < 5000; i++) {
    const lng = minX + rand() * (maxX - minX);
    const lat = minY + rand() * (maxY - minY);
    if (!contains(feature.geometry, lng, lat)) continue;
    const county = countyAt(lng, lat);
    if (county) return { lat: round5(lat), lng: round5(lng), county };
  }
  throw new Error('Could not place a point in ' + feature.properties.ICB26NM);
}

// Real NHS England regions for each ceremonial county (public geography).
const REGION_OF_COUNTY = {
  'Greater London': 'London',
  Cheshire: 'North West', Cumbria: 'North West', 'Greater Manchester': 'North West', Lancashire: 'North West', Merseyside: 'North West',
  'County Durham': 'North East and Yorkshire', 'East Riding of Yorkshire': 'North East and Yorkshire', 'North Yorkshire': 'North East and Yorkshire',
  Northumberland: 'North East and Yorkshire', 'South Yorkshire': 'North East and Yorkshire', 'Tyne and Wear': 'North East and Yorkshire', 'West Yorkshire': 'North East and Yorkshire',
  Derbyshire: 'Midlands', Herefordshire: 'Midlands', Leicestershire: 'Midlands', Lincolnshire: 'Midlands', Northamptonshire: 'Midlands',
  Nottinghamshire: 'Midlands', Rutland: 'Midlands', Shropshire: 'Midlands', Staffordshire: 'Midlands', Warwickshire: 'Midlands',
  'West Midlands': 'Midlands', Worcestershire: 'Midlands',
  Bedfordshire: 'East of England', Cambridgeshire: 'East of England', Essex: 'East of England', Hertfordshire: 'East of England', Norfolk: 'East of England', Suffolk: 'East of England',
  Berkshire: 'South East', Buckinghamshire: 'South East', 'East Sussex': 'South East', Hampshire: 'South East', 'Isle of Wight': 'South East',
  Kent: 'South East', Oxfordshire: 'South East', Surrey: 'South East', 'West Sussex': 'South East',
  Bristol: 'South West', Cornwall: 'South West', Devon: 'South West', Dorset: 'South West', Gloucestershire: 'South West', Somerset: 'South West', Wiltshire: 'South West',
};
for (const f of counties.features)
  if (!REGION_OF_COUNTY[f.properties.county]) throw new Error('No region for county ' + f.properties.county);

// ---------- invented names ----------
const STEMS = ['Quill', 'Vexa', 'Tamber', 'Orrin', 'Zel', 'Pellin', 'Corvel', 'Ulvar', 'Brisk', 'Mallen', 'Thorv', 'Skeld',
  'Drav', 'Fennick', 'Lomber', 'Ospen', 'Prister', 'Rundle', 'Tolver', 'Wexel', 'Yelver', 'Grisden', 'Hobble', 'Kinver',
  'Marrow', 'Nettle', 'Quorn', 'Saffer', 'Trell', 'Varden', 'Wimber', 'Bracken', 'Cobble', 'Dunnet', 'Elsper', 'Frayne'];
const ENDS = ['mere', 'holt', 'wick', 'combe', 'stead', 'brook', 'ford', 'gate', 'shaw', 'dale', 'field', 'marsh', 'quay', 'thorpe', 'haven', 'moor'];
const usedPlaces = new Set();
function place() {
  for (;;) {
    const p = pick(STEMS) + pick(ENDS);
    if (!usedPlaces.has(p)) { usedPlaces.add(p); return p; }
  }
}
const usedNames = new Set();
function unique(make) {
  for (;;) {
    const n = make();
    if (!usedNames.has(n)) { usedNames.add(n); return n; }
  }
}
function postcode() {
  // UK postcodes never start with Q, V or X, so these can't be real.
  const L = 'ABDEFGHJLNPQRSTUWXYZ';
  return `${pick(['Q', 'V', 'X'])}${pick([...L])}${int(1, 29)} ${int(1, 9)}${pick([...L])}${pick([...L])}`;
}
const pad = (n, w) => String(n).padStart(w, '0');

// ---------- ICBs: invented names on real outlines ----------
const icbs = icbGeo.features.map((f, i) => {
  const name = unique(() => (chance(0.6) ? `NHS ${place()} and ${place()} Integrated Care Board` : `NHS ${place()} Integrated Care Board`));
  const code = `ICB${pad(i + 1, 2)}`;
  const ons = `E549${pad(i + 1, 5)}`; // ONS-style code (E54 prefix); invented number
  f.properties = { ICB26CD: ons, ICB26NM: name };
  const votes = {};
  for (let k = 0; k < 15; k++) {
    const p = pointIn(f);
    votes[REGION_OF_COUNTY[p.county]] = (votes[REGION_OF_COUNTY[p.county]] ?? 0) + 1;
  }
  const region = Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
  return { feature: f, name, code, ons, region };
});

// ---------- products (invented) ----------
const ID_PRODUCTS = { latch: 'Latchkey Sign-in', roll: 'Rollcall Access Reviews', porch: 'Porchlight Admin' };
const OPS_PRODUCTS = { shed: 'Toolshed Devices', lamp: 'Lamplight Monitoring', switch: 'Switchroom Helpdesk', stitch: 'Stitchwork Updates' };

/** Write a product list the way people type it: abbreviations, odd case, repeats, stray commas. */
function messyProducts(map, keys) {
  const parts = keys.map((k) => {
    const r = rand();
    if (r < 0.4) return map[k];
    if (r < 0.7) return k;
    if (r < 0.85) return k.toUpperCase();
    return ` ${map[k]} `; // stray spaces, trimmed by the parser
  });
  if (keys.length && chance(0.08)) parts.push(pick(keys)); // repeated token, deduped by the parser
  let s = parts.join(chance(0.2) ? ',' : ', ');
  if (chance(0.06)) s += ',';
  return s;
}

const RESELLERS = ['Quillbrook IT Services', 'Tamberline Solutions', 'Orrinvale Technology', 'Pellacombe Networks', 'Vexmoor Digital', 'Skeldon Systems'];
const DISTRIBUTORS = ['Larkspan Distribution', 'Corrimead Wholesale'];
const TEAMS = ['Account team A', 'Account team B', 'Account team C', 'Account team D'];
const SNAPSHOT = new Date(Date.UTC(2026, 5, 30));
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);

const COLUMNS = ['ods_code', 'official_name', 'trust_type', 'nation', 'nhs_region', 'ceremonial_county', 'icb_code', 'icb_name',
  'partner_icbs', 'partner_icb_count', 'hq_postcode', 'lat', 'lng', 'coord_precision', 'is_customer', 'coverage_status',
  'identity_product_count', 'it_ops_product_count', 'total_products', 'identity_products', 'it_ops_products', 'earliest_expiry', 'latest_expiry',
  'resellers', 'purchase_type', 'org_type', 'mapping_note', 'expired_products', 'expired_product_dates', 'change_log',
  'channel_type', 'distributor', 'reseller', 'kam'];

/** Fill the commercial columns of a row from its coverage status. */
function fillCommercial(row, status, { expired = false } = {}) {
  const customer = status !== 'Whitespace';
  row.coverage_status = status;
  row.is_customer = customer && status !== 'Lapsed' ? pick(['Y', 'Y', 'Y', 'Yes', 'yes', 'y']) : pick(['N', 'N', 'N', 'No', '']);
  if (!customer) {
    for (const k of ['identity_product_count', 'it_ops_product_count', 'total_products']) row[k] = '0';
    return row;
  }
  const idKeys = Object.keys(ID_PRODUCTS);
  const opsKeys = Object.keys(OPS_PRODUCTS);
  let identity = [];
  let itOps = [];
  if (status === 'Both' || status === 'Identity only' || (status === 'Lapsed' && chance(0.6))) identity = shuffle(idKeys).slice(0, int(1, 3));
  if (status === 'Both' || status === 'IT ops only' || (status === 'Lapsed' && identity.length === 0)) itOps = shuffle(opsKeys).slice(0, int(1, 4));
  row.identity_products = identity.length ? messyProducts(ID_PRODUCTS, identity) : pick(['', '', '-']);
  row.it_ops_products = itOps.length ? messyProducts(OPS_PRODUCTS, itOps) : pick(['', '', '-']);
  row.identity_product_count = String(identity.length);
  row.it_ops_product_count = String(itOps.length);
  row.total_products = String(identity.length + itOps.length);

  if (status === 'Lapsed') {
    const end = addDays(SNAPSHOT, -int(30, 600));
    row.latest_expiry = chance(0.7) ? iso(end) : '';
    row.earliest_expiry = row.latest_expiry ? iso(addDays(end, -int(0, 200))) : '';
    if (chance(0.6)) {
      const lost = [...identity.map((k) => ID_PRODUCTS[k]), ...itOps.map((k) => OPS_PRODUCTS[k])].slice(0, 2);
      row.expired_products = lost.join(', ');
      row.expired_product_dates = lost.map((p) => `${p} expired ${iso(end)}`).join('; ');
    }
  } else {
    const first = addDays(SNAPSHOT, int(10, 900));
    const r = rand();
    if (r < 0.06) { row.earliest_expiry = 'TBC'; row.latest_expiry = ''; }
    else if (r < 0.1) { row.earliest_expiry = ''; row.latest_expiry = ''; }
    else if (r < 0.13) { row.earliest_expiry = `${pick(['Mar', 'Sep', 'Dec'])} ${int(2027, 2028)}`; row.latest_expiry = ''; }
    else {
      row.earliest_expiry = iso(first);
      row.latest_expiry = identity.length + itOps.length > 1 ? iso(addDays(first, int(0, 500))) : iso(first);
    }
    if (expired) {
      const all = [...identity.map((k) => [k, ID_PRODUCTS[k]]), ...itOps.map((k) => [k, OPS_PRODUCTS[k]])];
      const [k, full] = pick(all);
      const when = iso(addDays(SNAPSHOT, -int(15, 400)));
      row.expired_products = chance(0.4) ? k : full; // abbreviations get expanded here too
      row.expired_product_dates = `${full} expired ${when}`;
    }
  }

  const route = weighted([['Direct', 4], ['Reseller', 4], ['Direct; Reseller', 1], ['Direct, Reseller', 1],
    ['Direct; Direct, Reseller', 1], ['reseller', 1], ['', 1], ['Framework call-off', 0.5]]);
  row.purchase_type = route;
  const viaReseller = /reseller/i.test(route);
  row.channel_type = viaReseller ? (/direct/i.test(route) ? 'Direct + Reseller' : 'Reseller') : route ? 'Direct' : '';
  if (viaReseller) {
    const reseller = pick(RESELLERS);
    row.reseller = chance(0.1) ? `${reseller} ` : reseller;
    if (chance(0.5)) row.distributor = pick(DISTRIBUTORS);
    if (chance(0.4)) row.resellers = chance(0.5) ? `${reseller}; ${pick(RESELLERS)}` : reseller;
  }
  row.kam = chance(0.05) ? 'account team b ' : chance(0.9) ? pick(TEAMS) : '';
  return row;
}

function baseRow(fields) {
  return Object.fromEntries(COLUMNS.map((c) => [c, fields[c] ?? '']));
}

// ---------- England trusts ----------
const TRUST_TYPES = [
  ['Acute - Teaching', 3, () => pick([`${place()} University Hospitals NHS Foundation Trust`, `${place()} and ${place()} University Hospitals NHS Trust`])],
  ['Acute - Large', 3, () => pick([`${place()} Hospitals NHS Foundation Trust`, `${place()} and ${place()} Hospitals NHS Trust`])],
  ['Acute - Medium', 3, () => pick([`${place()} General Hospital NHS Trust`, `${place()} Hospitals NHS Foundation Trust`])],
  ['Acute - Small', 1, () => `${place()} District Hospital NHS Trust`],
  ['Acute - Specialist', 1, () => pick([`${place()} Children's Hospital NHS Foundation Trust`, `${place()} Heart and Lung NHS Foundation Trust`, `${place()} Eye Hospital NHS Foundation Trust`])],
  ['Mental Health and Learning Disability', 3, () => pick([`${place()} Mental Health NHS Foundation Trust`, `${place()} Partnership NHS Foundation Trust`])],
  ['Community', 2, () => `${place()} Community Health Services NHS Trust`],
  ['Ambulance', 0.6, () => `${place()} Ambulance Service NHS Foundation Trust`],
  ['Care Trust', 0.3, () => `${place()} Care NHS Trust`],
];

const ENGLAND_TRUSTS = 172;
const perIcb = icbs.map(() => 4);
for (let left = ENGLAND_TRUSTS - 4 * icbs.length; left > 0; left--) perIcb[int(0, icbs.length - 1)]++;

const england = [];
icbs.forEach((icb, i) => {
  for (let k = 0; k < perIcb[i]; k++) {
    const [type, , makeName] = weighted(TRUST_TYPES.map((t) => [t, t[1]]));
    const p = placed(() => pointIn(icb.feature));
    england.push({
      icb,
      status: weighted([['Whitespace', 45], ['Both', 17], ['Identity only', 16], ['IT ops only', 14], ['Lapsed', 4]]),
      expired: false,
      row: baseRow({
        ods_code: `DEMO-T${pad(england.length + 1, 3)}`,
        official_name: unique(makeName),
        trust_type: type,
        nation: 'England',
        nhs_region: icb.region,
        ceremonial_county: p.county,
        icb_code: icb.code,
        icb_name: icb.name,
        hq_postcode: postcode(),
        lat: String(p.lat),
        lng: String(p.lng),
        coord_precision: chance(0.08) ? 'approx_postcode_district_centroid' : 'invented',
      }),
    });
  }
});

// ---------- merger groups (England) ----------
// Each spec forces a situation a rule must handle; the rest are random.
const GROUP_SPECS = [
  { status: 'MERGER IN PROCESS', members: ['Whitespace', 'Whitespace', 'Whitespace'] }, // rule 2, "no customers yet"
  { status: 'GROUP LIVE', members: ['Both', 'Whitespace'] }, // rules 3 and 2
  { status: 'GROUP — PHASED', members: ['Lapsed', 'Whitespace', 'IT ops only'] }, // rule 1 beats rule 2 and 3
  { status: 'GROUP LIVE — NEW', members: ['Identity only', 'IT ops only'], expiredIndex: 0 }, // current customer with expired product: rule 1 beats 3
  { status: 'COMPLETE', members: ['Both', 'Identity only'] }, // rule 4
  { status: 'NEW ENTITY', members: ['Whitespace', 'Whitespace'] }, // rule 5
  { status: 'TRANSFER COMPLETE', members: ['IT ops only', 'Whitespace'] }, // rules 4 and 5
  { status: 'DE-ESCALATED', members: ['Both', 'Whitespace'] }, // rule 6 for a customer and a non-customer
  { status: 'WATCH', members: ['Whitespace', 'Identity only'] }, // rule 6
  { status: 'On hold', members: ['IT ops only', 'Whitespace', 'Whitespace'] }, // rule 6 via "ON HOLD"
];
const RANDOM_STATUSES = ['GROUP LIVE', 'MERGER IN PROCESS', 'COMPLETE', 'PAUSED', 'GROUP — DE-ESCALATED', 'GROUP LIVE'];
for (let i = 0; i < 6; i++) GROUP_SPECS.push({ status: RANDOM_STATUSES[i], members: Array(int(2, 4)).fill(null) });

const inGroup = new Set();
const groups = [];
for (const spec of GROUP_SPECS) {
  const icb = pick(icbs.filter((c) => england.filter((t) => t.icb === c && !inGroup.has(t)).length >= spec.members.length));
  const pool = shuffle(england.filter((t) => t.icb === icb && !inGroup.has(t))).slice(0, spec.members.length);
  pool.forEach((t, i) => {
    inGroup.add(t);
    if (spec.members[i]) t.status = spec.members[i];
    if (spec.expiredIndex === i) t.expired = true;
  });
  groups.push({ name: unique(() => `${place()} ${pick(['Hospitals Group', 'Health Partnership', 'Care Alliance', 'Group'])}`), status: spec.status, members: pool });
}

// Current customers with one expired product, outside mergers (rule 1, current customer case).
for (const t of shuffle(england.filter((x) => !inGroup.has(x) && ['Both', 'Identity only', 'IT ops only'].includes(x.status))).slice(0, 14)) t.expired = true;

for (const t of england) fillCommercial(t.row, t.status, { expired: t.expired });

// ---------- deliberate mess in the England file ----------
const notGrouped = shuffle(england.filter((t) => !inGroup.has(t)));
// coverage_status left blank or written wrongly: the app derives it from the products.
for (const t of notGrouped.slice(0, 4)) t.row.coverage_status = '';
notGrouped[4].row.coverage_status = 'identity+it ops';
notGrouped[5].row.coverage_status = 'Prospect';
// Product counts disagree with the lists (counts blank).
for (const t of notGrouped.slice(6, 9)) { t.row.identity_product_count = ''; t.row.it_ops_product_count = ''; }
// A product name that is not in the abbreviation table: shown as written.
const legacyRow = england.find((t) => t.status === 'IT ops only' && !t.expired);
legacyRow.row.it_ops_products += ', Legacy Toolkit';
// is_customer contradicts coverage_status (check-data flags this; the app goes by coverage_status).
const contra = england.find((t) => t.status === 'Identity only' && !inGroup.has(t));
contra.row.is_customer = 'N';
// Missing ODS code: the app makes one up from the name.
notGrouped[10].row.ods_code = '';
// Partner ICBs, change logs with commas, quotes and line breaks, mapping notes.
for (const t of notGrouped.slice(11, 20)) {
  const other = pick(icbs.filter((c) => c !== t.icb));
  t.row.partner_icbs = `${t.icb.code}: ${t.icb.name}; ${other.code}: ${other.name}`;
  t.row.partner_icb_count = '2';
}
notGrouped[20].row.change_log = 'Renamed in 2025, see "board paper 14".\nStatus checked again in May.';
notGrouped[21].row.change_log = 'Moved from the old ICB, kept the same account team';
notGrouped[22].row.mapping_note = 'Main site sits on the ICB border; mapped to the ICB that commissions most of its services.';
notGrouped[23].row.trust_type = notGrouped[23].row.trust_type + ' '; // trailing space, trimmed on load
notGrouped[24].row.lat = ` ${notGrouped[24].row.lat}`;

const englandRows = england.map((t) => t.row);
// Rows the loader drops, each for a different reason.
englandRows.splice(40, 0, baseRow({ ods_code: 'DEMO-T900', official_name: '', nation: 'England', icb_code: 'ICB01', lat: '52.1', lng: '-1.2' }));
englandRows.splice(90, 0, baseRow({ ods_code: 'DEMO-T901', official_name: unique(() => `${place()} Hospitals NHS Trust`), trust_type: 'Acute - Medium', nation: 'England', icb_code: icbs[3].code, icb_name: icbs[3].name, lat: 'TBC', lng: '' }));
englandRows.splice(130, 0, baseRow({ ods_code: 'DEMO-T902', official_name: unique(() => `${place()} Community Health Services NHS Trust`), trust_type: 'Community', nation: 'England', nhs_region: 'Midlands', icb_code: '', lat: '52.6', lng: '-1.9' }));

// ---------- Wales and Scotland ----------
const WALES_AREAS = [['Gwynedd', 'North Wales', 52.9, -4.0], ['Conwy', 'North Wales', 53.15, -3.75], ['Powys', 'Mid Wales', 52.35, -3.4],
  ['Ceredigion', 'Mid Wales', 52.25, -4.0], ['Pembrokeshire', 'South West Wales', 51.85, -4.85], ['Carmarthenshire', 'South West Wales', 51.9, -4.15],
  ['Swansea', 'South West Wales', 51.63, -3.95], ['Cardiff', 'South Wales', 51.49, -3.18], ['Rhondda Cynon Taf', 'South Wales', 51.65, -3.45],
  ['Newport', 'South East Wales', 51.59, -3.0], ['Monmouthshire', 'South East Wales', 51.75, -2.85]];
const SCOT_AREAS = [['Glasgow City', 'West of Scotland', 55.86, -4.25], ['Argyll and Bute', 'West of Scotland', 56.2, -5.3],
  ['Renfrewshire', 'West of Scotland', 55.83, -4.55], ['Fife', 'East of Scotland', 56.2, -3.1], ['City of Edinburgh', 'East of Scotland', 55.93, -3.25],
  ['Perth and Kinross', 'East of Scotland', 56.6, -3.7], ['Highland', 'North of Scotland', 57.45, -4.6], ['Aberdeenshire', 'North of Scotland', 57.25, -2.6],
  ['Angus', 'North of Scotland', 56.7, -2.9], ['Stirling', 'West of Scotland', 56.2, -4.2]];

function nearOnLand(lat, lng) {
  for (let i = 0; i < 500; i++) {
    const la = lat + (rand() - 0.5) * 0.25;
    const ln = lng + (rand() - 0.5) * 0.4;
    if (onLand(ln, la)) return [round5(la), round5(ln)];
  }
  throw new Error(`No land near ${lat},${lng}`);
}

function devolved(nation, areas, count, makeName, typeOf) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const [area, region, la, ln] = areas[i % areas.length];
    const [lat, lng] = placed(() => nearOnLand(la, ln));
    const code = `DEMO-${nation === 'Wales' ? 'W' : 'S'}${pad(i + 1, 2)}`;
    const name = unique(makeName);
    const row = baseRow({ ods_code: code, official_name: name, trust_type: typeOf(name), nation, nhs_region: region,
      ceremonial_county: area, icb_code: chance(0.7) ? code : '', icb_name: name, hq_postcode: postcode(),
      lat: String(lat), lng: String(lng), coord_precision: 'invented' });
    const status = weighted([['Whitespace', 50], ['Both', 15], ['Identity only', 15], ['IT ops only', 15], ['Lapsed', 5]]);
    out.push(fillCommercial(row, status, { expired: status !== 'Whitespace' && status !== 'Lapsed' && chance(0.2) }));
  }
  return out;
}
const walesRows = devolved('Wales', WALES_AREAS, 11,
  () => pick([`${place()} University Health Board`, `${place()} Teaching Health Board`, `${place()} Health Board`, `${place()} Specialist NHS Trust`]),
  (n) => (/Board$/.test(n) ? 'Local Health Board' : 'NHS Trust'));
// Nation written three ways: the parser accepts "Wales", "NHS Wales", or falls back to the file default.
walesRows[1].nation = 'NHS Wales';
walesRows[2].nation = '';
// Make sure Wales has a current customer with an expired product (rule 1).
const wExp = walesRows.find((r) => ['Both', 'Identity only', 'IT ops only'].includes(r.coverage_status));
if (wExp && !wExp.expired_products) {
  const first = (wExp.identity_products || wExp.it_ops_products).split(',')[0].trim();
  wExp.expired_products = first;
  wExp.expired_product_dates = `${first} expired 2026-04-30`;
}

const scotRows = devolved('Scotland', SCOT_AREAS, 15,
  () => (chance(0.75) ? `NHS ${place()}` : `NHS ${place()} Special Health Board`),
  (n) => (/Special/.test(n) ? 'Special Health Board' : 'Territorial Health Board'));
for (const r of scotRows) if (/Special/.test(r.official_name)) r.nhs_region = 'National';

// ---------- non-trust organisations (England) ----------
const nt = [];
function nonTrust(fields, status, opts) {
  const icb = fields.icb;
  const p = fields.at ?? placed(() => pointIn(icb.feature));
  const row = baseRow({ ...fields, nation: 'England', nhs_region: icb.region, icb_name: fields.icb_name ?? icb.name,
    icb_code: fields.icb_code ?? icb.code, hq_postcode: postcode(), lat: String(p.lat), lng: String(p.lng), coord_precision: fields.coord_precision ?? 'invented' });
  delete row.icb; delete row.at;
  fillCommercial(row, status === 'Customer' ? 'Identity only' : status, opts);
  if (status === 'Customer') { row.coverage_status = 'Customer'; row.identity_products = ''; row.identity_product_count = '0'; row.total_products = '0'; }
  row.is_customer = 'Y';
  nt.push(row);
  return { row, p };
}
const [i1, i2, i3, i4, i5, i6] = shuffle(icbs);
nonTrust({ ods_code: 'DEMO-N01', official_name: i1.name, org_type: 'ICB', icb: i1, icb_code: i1.ons }, 'Identity only'); // ONS code, resolved by name
nonTrust({ ods_code: 'DEMO-N02', official_name: i2.name, org_type: 'ICB', icb: i2 }, 'IT ops only');
nonTrust({ ods_code: 'DEMO-N03', official_name: i3.name, org_type: 'ICB', icb: i3, mapping_note: 'Shortened name used in the contract.' }, 'Both');
const ccg = nonTrust({ ods_code: 'DEMO-N04', official_name: `NHS ${place()} Clinical Commissioning Group`, org_type: 'Former CCG', icb: i4 }, 'Customer');
nonTrust({ ods_code: 'DEMO-N05', official_name: `NHS ${place()} Clinical Commissioning Group`, org_type: 'Former CCG', icb: i4, at: ccg.p }, 'Whitespace'); // same pin as N04
nonTrust({ ods_code: 'DEMO-N06', official_name: `NHS ${place()} Integrated Care Board`, org_type: 'Former ICB', icb: i5 }, 'Identity only');
nonTrust({ ods_code: 'DEMO-N07', official_name: `NHS ${place()} Place Partnership`, org_type: 'Sub-ICB reference', icb: i5 }, 'IT ops only');
nonTrust({ ods_code: 'DEMO-N08', official_name: `${place()} Commissioning Support Unit`, org_type: 'CSU', icb: i6 }, 'Both', { expired: true }); // rule 1
nonTrust({ ods_code: 'DEMO-N09', official_name: `NHS ${place()} Health and Care Board`, org_type: 'ICB', icb: i6, icb_code: i6.ons,
  icb_name: i6.name.toUpperCase().replace(/ /g, '  '), coord_precision: 'approx_postcode_district_centroid' }, 'Identity only'); // case and spacing differ
nonTrust({ ods_code: england[7].row.ods_code, official_name: england[7].row.official_name, org_type: 'ICB', icb: england[7].icb }, 'Identity only'); // duplicate of a trust: skipped

// ---------- merger spreadsheet rows ----------
const SIGNALS = ['Shared CEO', 'Provider collab', 'Regulator review', 'Budget pressure', 'Board papers', 'ICB plan', 'Shared IT'];
const WEIGHTS = [2, 2, 1, 1, 2, 2, 2]; // adds up to 12
function sheetName(name) {
  const r = rand();
  if (r < 0.15) return name.replace(/ and /g, ' & ');
  if (r < 0.3) return name.replace(/NHS Foundation Trust$/, 'NHS Trust').replace(/NHS Trust$/, 'Foundation Trust');
  if (r < 0.4) return name.toUpperCase();
  if (r < 0.5) return name.replace(/ NHS( Foundation)? Trust$/, '');
  if (r < 0.55) return `  ${name.replace(/ /, '  ')} `;
  return name;
}
const sheet = [];
for (const g of groups) {
  const values = SIGNALS.map(() => weighted([['YES', 3], ['Partial', 2], ['No', 2], ['', 1]]));
  const score = Math.round(values.reduce((s, v, i) => s + (/^yes$/i.test(v) ? WEIGHTS[i] : /partial/i.test(v) ? WEIGHTS[i] / 2 : 0), 0));
  const urgency = /COMPLETE|NEW ENTITY/i.test(g.status) ? 'Low' : /WATCH|ESCALAT|PAUSED|HOLD/i.test(g.status) ? 'Low' : score >= 8 ? 'High' : 'Medium';
  for (const t of g.members) {
    sheet.push({
      Trust: sheetName(t.row.official_name), Region: t.row.nhs_region, 'Merger group': g.name, 'Score\n/12': score,
      'Merger status': g.status, Urgency: urgency,
      'Group CEO': pick(['Joint chief executive in post', 'Separate chief executives', 'Interim joint chief executive', '']),
      'Merger date': /COMPLETE|NEW ENTITY/i.test(g.status) ? `Completed ${pick(['1 April', '1 October'])} ${int(2024, 2026)}` : pick(['Target 1 April 2027', 'No legal merger date set', 'Target 1 October 2027']),
      'Latest intel': pick(['Joint board papers describe one shared IT plan.', 'Staff sign-in systems still separate.', 'Consultation on a single board has started.', 'Plans slowed after a leadership change.']),
      ...Object.fromEntries(SIGNALS.map((s, i) => [s, chance(0.1) ? values[i].toLowerCase() + ' ' : values[i]])),
    });
  }
}
// Rows that aren't in a merger group (blank score) or have no usable score: the converter skips them.
for (const t of shuffle(england.filter((x) => !inGroup.has(x))).slice(0, 12))
  sheet.push({ Trust: t.row.official_name, Region: t.row.nhs_region, 'Merger group': '', 'Score\n/12': '', 'Merger status': '' });
sheet.push({ Trust: england.find((x) => !inGroup.has(x)).row.official_name, Region: 'London', 'Merger group': 'Unconfirmed pairing', 'Score\n/12': 'TBC', 'Merger status': 'WATCH' });
// A merger row naming a trust that isn't in the trust list: check-data reports it as unmatched.
sheet.push({ Trust: `${place()} Hospitals NHS Foundation Trust`, Region: 'South West', 'Merger group': groups[0].name, 'Score\n/12': 9,
  'Merger status': groups[0].status, Urgency: 'High', 'Group CEO': '', 'Merger date': 'Target 1 April 2027', 'Latest intel': 'Named in a board paper only.',
  ...Object.fromEntries(SIGNALS.map((s) => [s, 'Partial'])) });

// ---------- write files ----------
function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function writeCsv(file, rows, { bom = false, crlf = false, header = COLUMNS, headerLabels = header, blankLines = [] } = {}) {
  const eol = crlf ? '\r\n' : '\n';
  const lines = [headerLabels.map(csvCell).join(',')];
  rows.forEach((r, i) => {
    if (blankLines.includes(i)) lines.push('');
    lines.push(header.map((c) => csvCell(r[c])).join(','));
  });
  fs.writeFileSync(file, (bom ? '\uFEFF' : '') + lines.join(eol) + eol, 'utf8');
}

fs.mkdirSync(SAMPLE, { recursive: true });
// England: byte-order mark, Windows line endings, headers in odd case and spacing, blank lines.
const englandHeader = COLUMNS.map((c) => (c === 'official_name' ? ' Official_Name' : c === 'coverage_status' ? 'COVERAGE_STATUS ' : c));
writeCsv(path.join(SAMPLE, 'trust_app_data.csv'), englandRows, { bom: true, crlf: true, headerLabels: englandHeader, blankLines: [60, 61, 150] });
writeCsv(path.join(SAMPLE, 'nhs_wales_trusts.csv'), walesRows);
// Scotland: no nation column at all; the loader uses the file's default nation.
const scotCols = COLUMNS.filter((c) => c !== 'nation');
writeCsv(path.join(SAMPLE, 'nhs_scotland_trusts.csv'), scotRows, { header: scotCols });
writeCsv(path.join(SAMPLE, 'non_trust_orgs_additions.csv'), nt);
fs.writeFileSync(path.join(BOUNDS, 'icb_boundaries_2026.geojson'), JSON.stringify(icbGeo));
fs.writeFileSync(path.join(SAMPLE, 'settings.json'), JSON.stringify({
  snapshotDate: '2026-06-30',
  notice: 'All trusts, customers and mergers shown are invented.',
}, null, 2) + '\n');

const sheetHeader = ['Trust', 'Region', 'Merger group', 'Score\n/12', 'Merger status', 'Urgency', 'Group CEO', 'Merger date', 'Latest intel', ...SIGNALS];
writeCsv(mergerSheetOut, sheet, { header: sheetHeader });

console.log(`England: ${englandRows.length} rows (${england.length} trusts + 3 the loader drops)`);
console.log(`Wales: ${walesRows.length} · Scotland: ${scotRows.length} · Non-trust: ${nt.length} (1 duplicates a trust)`);
console.log(`Merger groups: ${groups.length}, ${groups.reduce((s, g) => s + g.members.length, 0)} trusts · sheet rows: ${sheet.length}`);
console.log(`ICB polygons renamed: ${icbs.length}`);
if (avoid.length) console.log(`Pins moved away from avoided points: ${nudged}`);
