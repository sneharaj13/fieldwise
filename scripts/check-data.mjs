// Checks a data folder before you build the map with it. It loads your files
// through the app's own parsing code (not a copy), then reports what the app
// will show and anything that will silently go missing:
//   A. rows dropped, and why          F. product tokens not in the abbreviation table
//   B. coverage status taken vs derived  G. ICB polygons ↔ trust ICB names
//   C. is_customer vs coverage status    H. county polygons ↔ trust counties
//   D. totals by nation                  I. non-trust ICB code resolution
//   E. channel / partner / distributor   J. merger rows matched to trusts
//   K. how many organisations each of the ten rules fires for
//
// Run:  npm run check-data
//       DATA_DIR=../my-data npm run check-data
// Exit code 1 only when the app could not load the data at all.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.resolve(process.env.DATA_DIR ?? path.join(root, 'data/sample'));
const boundariesDir = path.resolve(process.env.BOUNDARIES_DIR ?? path.join(root, 'data/boundaries'));

const server = await createServer({ root, configFile: path.join(root, 'vite.config.ts'), logLevel: 'error',
  server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } });
const load = (p) => server.ssrLoadModule(p);
let exitCode = 0;
try {
  const { buildTerritory, DATA_FILES, BOUNDARY_FILES } = await load('/src/data/loadTerritory.ts');
  const { parseCsvToRows, normHeaderCell } = await load('/src/data/csvParse.ts');
  const { parseNation } = await load('/src/lib/nation.ts');
  const { buildMergerIndex, buildMergerGroups } = await load('/src/data/mergerData.ts');
  const { suggest, mergerStageKey } = await load('/src/lib/suggest.ts');
  const { isCustomer, COVERAGE_STATUS_LABEL } = await load('/src/lib/coverage.ts');
  const { channelBucket } = await load('/src/lib/channel.ts');
  const { icbNameKey } = await load('/src/lib/icbNameKey.ts');
  const { IDENTITY_ABBREVIATIONS, IT_OPS_ABBREVIATIONS } = await load('/src/lib/productAbbreviations.ts');

  const readDir = (dir, names) => Object.fromEntries(names
    .filter((n) => fs.existsSync(path.join(dir, n)))
    .map((n) => [n, fs.readFileSync(path.join(dir, n), 'utf8')]));
  const data = readDir(dataDir, Object.values(DATA_FILES));
  const bounds = readDir(boundariesDir, Object.values(BOUNDARY_FILES));

  let issues = 0;
  const flag = (msg) => { issues++; console.log('  ! ' + msg); };
  const tally = (arr, fn) => arr.reduce((a, x) => { const k = fn(x); a[k] = (a[k] || 0) + 1; return a; }, {});
  const show = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k || '(blank)'} ${v}`).join(' · ');

  console.log(`Data folder:       ${dataDir}`);
  console.log(`Boundaries folder: ${boundariesDir}\n`);
  for (const n of Object.values(DATA_FILES)) console.log(`  ${data[n] ? 'found  ' : 'missing'} ${n}`);
  for (const n of Object.values(BOUNDARY_FILES)) console.log(`  ${bounds[n] ? 'found  ' : 'missing'} ${n}`);

  const bundle = buildTerritory(data, bounds); // throws if the app couldn't load it
  const { trusts, nonTrustOrgs } = bundle;
  const all = [...trusts, ...nonTrustOrgs];

  // A. Row accounting. Re-reads each CSV with the app's CSV parser and says why
  // rows that are not in the loaded set were dropped.
  console.log('\nA. ROWS: raw rows → loaded, with the reason for each dropped row');
  const files = [[DATA_FILES.trusts, 'England'], [DATA_FILES.wales, 'Wales'], [DATA_FILES.scotland, 'Scotland'], [DATA_FILES.nonTrust, 'England']];
  for (const [file, defNation] of files) {
    if (!data[file]) continue;
    const rows = parseCsvToRows(data[file].trim());
    const h = rows[0].map(normHeaderCell);
    const c = (n) => h.indexOf(n);
    let dropped = 0;
    const reasons = [];
    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r];
      const name = (cells[c('official_name')] ?? '').trim();
      const nation = c('nation') >= 0 ? parseNation(cells[c('nation')] ?? '', defNation) : defNation;
      const lat = Number.parseFloat(cells[c('lat')] ?? ''), lng = Number.parseFloat(cells[c('lng')] ?? '');
      let why = '';
      if (!name) why = 'blank official_name';
      else if (!Number.isFinite(lat) || !Number.isFinite(lng)) why = `lat/lng not a number ("${cells[c('lat')] ?? ''}", "${cells[c('lng')] ?? ''}")`;
      else if (nation === 'England' && !(cells[c('icb_code')] ?? '').trim()) why = 'England row with no icb_code';
      if (why) { dropped++; reasons.push(`row ${r + 1}: ${name || '(no name)'}: ${why}`); }
    }
    console.log(`  ${file}: ${rows.length - 1} rows → ${rows.length - 1 - dropped} loaded${dropped ? `, ${dropped} dropped` : ''}`);
    reasons.forEach((m) => flag(m));
  }
  const nonTrustRaw = data[DATA_FILES.nonTrust] ? parseCsvToRows(data[DATA_FILES.nonTrust].trim()).length - 1 : 0;
  if (nonTrustRaw) console.log(`  non-trust organisations shown: ${nonTrustOrgs.length} (rows whose ods_code is already a trust are skipped)`);

  // B/C. Coverage status.
  console.log('\nB. COVERAGE STATUS (coverage_status): taken as written, or worked out from the products');
  const VALID = ['Both', 'Identity only', 'IT ops only', 'Non-trust customer', 'Whitespace', 'Lapsed'];
  const raws = new Map();
  for (const [file] of files) {
    if (!data[file]) continue;
    const rows = parseCsvToRows(data[file].trim());
    const h = rows[0].map(normHeaderCell);
    for (const r of rows.slice(1)) raws.set((r[h.indexOf('official_name')] ?? '').trim(), (r[h.indexOf('coverage_status')] ?? '').trim());
  }
  let derived = 0;
  for (const t of all) {
    const raw = raws.get(t.trustName) ?? '';
    if (!VALID.includes(raw) && raw !== 'Customer') { derived++; console.log(`  derived (written "${raw}"): ${t.trustName} → ${t.coverageStatus}`); }
  }
  console.log(`  ${all.length - derived} taken as written, ${derived} worked out from products`);
  console.log('\nC. is_customer vs coverage status');
  let inconsistent = 0;
  for (const t of trusts) if (isCustomer(t.coverageStatus) !== t.isCustomer) { inconsistent++; flag(`${t.trustName}: is_customer=${t.isCustomer ? 'Y' : 'N'} but status "${t.coverageStatus}" (the app goes by the status)`); }
  if (!inconsistent) console.log('  all consistent');

  // D/E. Totals.
  console.log('\nD. TOTALS BY NATION');
  for (const n of bundle.nations) {
    const list = trusts.filter((t) => t.nation === n);
    const cust = list.filter((t) => isCustomer(t.coverageStatus)).length;
    console.log(`  ${n}: ${list.length} organisations, ${cust} customers (${list.length ? Math.round((cust / list.length) * 100) : 0}%)`);
    console.log(`    ${show(tally(list, (t) => COVERAGE_STATUS_LABEL[t.coverageStatus]))}`);
  }
  console.log(`  Non-trust customers (England): ${nonTrustOrgs.length}`);
  console.log('\nE. CHANNEL / PARTNER / DISTRIBUTOR (customers)');
  const customers = all.filter((t) => isCustomer(t.coverageStatus));
  console.log(`  channel: ${show(tally(customers, channelBucket))}`);
  console.log(`  partners: ${new Set(all.map((t) => t.reseller.trim()).filter(Boolean)).size} · distributors: ${new Set(all.map((t) => t.distributor.trim()).filter(Boolean)).size}`);

  // F. Products.
  console.log('\nF. PRODUCT NAMES not in the abbreviation table (shown exactly as written)');
  const known = new Set([...Object.values(IDENTITY_ABBREVIATIONS), ...Object.values(IT_OPS_ABBREVIATIONS)].map((s) => s.toLowerCase()));
  const unknown = new Set();
  for (const t of all) for (const p of [...t.identityProducts, ...t.itOpsProducts, ...t.expiredProducts]) if (!known.has(p.toLowerCase())) unknown.add(p);
  if (unknown.size) console.log('  ' + [...unknown].sort().join(' | '));
  else console.log('  none');

  // G/H. Polygons.
  console.log('\nG. ICB POLYGONS ↔ trust ICB names');
  const icbFeatures = bundle.icbGeoJson.features;
  const blank = icbFeatures.filter((f) => !f.properties.icb_code);
  console.log(`  ${icbFeatures.length} polygons, ${icbFeatures.length - blank.length} joined to trusts`);
  if (blank.length) {
    // Normal when your data covers only part of England; listed in case a name is misspelt.
    console.log(`  ${blank.length} polygon(s) have no trusts and show unshaded: ` +
      blank.slice(0, 8).map((f) => f.properties.ICB26NM).join('; ') + (blank.length > 8 ? `; and ${blank.length - 8} more` : ''));
  }
  const polyKeys = new Set(icbFeatures.map((f) => icbNameKey(f.properties.ICB26NM ?? '')));
  [...new Set(trusts.filter((t) => t.nation === 'England').map((t) => t.icbName))]
    .filter((n) => !polyKeys.has(icbNameKey(n)))
    .forEach((n) => flag(`trust ICB name with no polygon (ICB view can't shade it): ${n}`));
  console.log('\nH. COUNTY POLYGONS ↔ trust counties (England)');
  const countyNames = new Set(bundle.countiesGeoJson.features.map((f) => (f.properties.county ?? '').trim().toLowerCase()));
  const noCounty = [...new Set(trusts.filter((t) => t.nation === 'England').map((t) => t.county))].filter((c) => !countyNames.has(c.trim().toLowerCase()));
  if (noCounty.length) noCounty.forEach((c) => flag(`county with no polygon: ${c || '(blank)'}`));
  else console.log('  every England county matches a polygon');

  // I. Non-trust ICB codes.
  console.log('\nI. NON-TRUST ICB CODES (codes starting E54 are matched to a trust ICB by name)');
  const trustIcbCodes = new Set(trusts.map((t) => t.icbCode));
  for (const o of nonTrustOrgs) {
    const ok = trustIcbCodes.has(o.icbCode);
    console.log(`  ${o.odsCode.padEnd(10)} ${o.trustName.slice(0, 44).padEnd(44)} → ${o.icbCode}${ok ? '' : '  (no trust has this ICB code)'}`);
    if (!ok) issues++;
  }

  // J. Mergers.
  console.log('\nJ. MERGER ROWS ↔ trusts (matched by name, ignoring case, punctuation, "&"/"and" and "NHS (Foundation) Trust")');
  const warn = console.warn; console.warn = () => {};
  const index = buildMergerIndex(trusts, bundle.mergerFile);
  console.warn = warn;
  const groups = buildMergerGroups(trusts, index);
  console.log(`  ${index.matched} trusts matched across ${groups.length} groups · ${show(tally(groups, (g) => g.urgency))}`);
  index.unmatched.forEach((n) => flag(`merger row matches no trust: "${n}"`));

  // K. Rules.
  console.log('\nK. NEXT BEST ACTION: organisations per rule (first match wins)');
  const results = all.map((t) => ({ t, s: suggest(t, mergerStageKey(index.byId.get(t.id)?.urgency ?? null)) }));
  for (let rule = 1; rule <= 10; rule++) {
    const hits = results.filter((r) => r.s.priority === rule);
    const action = hits[0]?.s.action ?? '';
    console.log(`  Rule ${String(rule).padStart(2)}: ${String(hits.length).padStart(4)}  ${action}${hits[0] ? `   e.g. ${hits[0].t.trustName}: ${hits[0].s.facts}` : ''}`);
  }

  console.log(`\nSnapshot date: ${bundle.settings.snapshotLabel}${data[DATA_FILES.settings] ? '' : ' (no settings.json, so today)'}`);
  console.log(issues ? `\n${issues} thing(s) to look at above. The app still loads.` : '\nNothing to look at. The app loads this data cleanly.');
} catch (e) {
  console.error(`\nThe app could not load this data: ${e instanceof Error ? e.message : e}`);
  exitCode = 1;
} finally {
  await server.close();
}
process.exit(exitCode);
