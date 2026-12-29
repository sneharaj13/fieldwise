import { NATION_ORDER, type Nation } from '../lib/nation';
import { sortRegionsAllNations, sortRegionsForNation } from '../lib/regionOrder';
import type {
  CountyFeatureCollection,
  IcbFeatureCollection,
  RawMergerFile,
  TerritoryBundle,
  TrustRecord,
} from '../types/territory';
import { enrichIcbGeoJson } from './enrichIcbGeoJson';
import { prepareNonTrustOrgs } from './mergeNonTrustAdditions';
import { parseTrustAppCsv } from './parseTrustAppCsv';

/** The data files the app reads, by file name. */
export const DATA_FILES = {
  trusts: 'trust_app_data.csv',
  wales: 'nhs_wales_trusts.csv',
  scotland: 'nhs_scotland_trusts.csv',
  nonTrust: 'non_trust_orgs_additions.csv',
  merger: 'merger_signals.json',
  settings: 'settings.json',
} as const;

export const BOUNDARY_FILES = {
  counties: 'ceremonial_counties_england.geojson',
  icb: 'icb_boundaries_2026.geojson',
  ukOutline: 'uk_outline.geojson',
} as const;

/** File name → file text. Missing optional files are simply absent. */
export type RawFiles = Partial<Record<string, string>>;

export interface DataSettings {
  /** The date the data describes; renewal countdowns count from it. */
  snapshotDate: Date;
  /** The snapshot date as shown on the page. */
  snapshotLabel: string;
  /** A line shown under the title on every screen; blank hides it. */
  notice: string;
}

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/** settings.json → settings. No file, or no date, means "today". */
export function parseSettings(raw: string | undefined, today = new Date()): DataSettings {
  let parsed: { snapshotDate?: unknown; notice?: unknown } = {};
  if (raw) {
    try {
      parsed = JSON.parse(raw) as typeof parsed;
    } catch {
      throw new Error(`${DATA_FILES.settings} is not valid JSON.`);
    }
  }
  const m =
    typeof parsed.snapshotDate === 'string'
      ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(parsed.snapshotDate.trim())
      : null;
  if (parsed.snapshotDate && !m) {
    throw new Error(`${DATA_FILES.settings}: snapshotDate must look like 2026-06-30.`);
  }
  const date = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return {
    snapshotDate: date,
    snapshotLabel: `${date.getDate()} ${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}`,
    notice: typeof parsed.notice === 'string' ? parsed.notice.trim() : '',
  };
}

function sortNames(names: Iterable<string>): string[] {
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

function countByNation(trusts: TrustRecord[]): Record<Nation, number> {
  const counts: Record<Nation, number> = {
    England: 0,
    Wales: 0,
    Scotland: 0,
  };
  for (const t of trusts) {
    counts[t.nation] += 1;
  }
  return counts;
}

/**
 * Build the whole territory model from the raw text of the data files.
 * Pure: the browser passes in bundled files, tests and scripts pass in files
 * read from disk.
 */
export function buildTerritory(data: RawFiles, boundaries: RawFiles): TerritoryBundle {
  const trustCsv = data[DATA_FILES.trusts];
  if (!trustCsv) {
    throw new Error(`Missing ${DATA_FILES.trusts}. Put it in your data folder (see README).`);
  }
  for (const name of Object.values(BOUNDARY_FILES)) {
    if (!boundaries[name]) throw new Error(`Missing ${name} in the boundaries folder (see README).`);
  }

  const englandTrusts = parseTrustAppCsv(trustCsv, 'England');
  const walesCsv = data[DATA_FILES.wales];
  const scotlandCsv = data[DATA_FILES.scotland];
  const walesTrusts = walesCsv ? parseTrustAppCsv(walesCsv, 'Wales') : [];
  const scotlandTrusts = scotlandCsv ? parseTrustAppCsv(scotlandCsv, 'Scotland') : [];
  if (!walesCsv) console.warn(`Wales CSV not found (${DATA_FILES.wales}).`);
  if (!scotlandCsv) console.warn(`Scotland CSV not found (${DATA_FILES.scotland}).`);

  const trusts = [...englandTrusts, ...walesTrusts, ...scotlandTrusts];

  let mergerFile: RawMergerFile | null = null;
  const mergerRaw = data[DATA_FILES.merger];
  if (mergerRaw) {
    try {
      mergerFile = JSON.parse(mergerRaw) as RawMergerFile;
    } catch (err) {
      console.warn(`Merger intel: failed to parse ${DATA_FILES.merger}.`, err);
    }
  } else {
    console.warn(
      `Merger intel not found (${DATA_FILES.merger}). ` +
        'Run scripts/build_merger_signals.py to generate it. ' +
        'Merger layer will be empty until then.',
    );
  }

  const nonTrustCsv = data[DATA_FILES.nonTrust];
  const additions = nonTrustCsv ? parseTrustAppCsv(nonTrustCsv, 'England') : [];
  if (!nonTrustCsv) {
    console.warn(
      `Non-trust org CSV not found (${DATA_FILES.nonTrust}). ` +
        'Non-trust customers will not appear on the map.',
    );
  }
  const nonTrustOrgs = prepareNonTrustOrgs(englandTrusts, additions);
  const countiesGeoJson = JSON.parse(boundaries[BOUNDARY_FILES.counties]!) as CountyFeatureCollection;
  const rawIcbGeo = JSON.parse(boundaries[BOUNDARY_FILES.icb]!) as IcbFeatureCollection;
  const ukOutlineGeoJson = JSON.parse(boundaries[BOUNDARY_FILES.ukOutline]!) as GeoJSON.FeatureCollection;
  const { geoJson: icbGeoJson, icbs: englandIcbs } = enrichIcbGeoJson(
    rawIcbGeo,
    englandTrusts,
  );
  const icbs = englandIcbs;
  const settings = parseSettings(data[DATA_FILES.settings]);

  const nations: Nation[] = NATION_ORDER.filter(
    (n) => trusts.some((t) => t.nation === n),
  );

  const regionsByNation = new Map<Nation, string[]>();
  for (const nation of nations) {
    const regionSet = new Set(
      trusts.filter((t) => t.nation === nation).map((t) => t.region),
    );
    regionsByNation.set(nation, sortRegionsForNation(nation, regionSet));
  }

  const regions = sortRegionsAllNations(trusts);

  const counties = sortNames(trusts.map((t) => t.county));
  const countiesByRegion = new Map<string, string[]>();
  for (const t of trusts) {
    const list = countiesByRegion.get(t.region) ?? [];
    if (!list.includes(t.county)) list.push(t.county);
    countiesByRegion.set(t.region, list);
  }
  for (const [region, list] of countiesByRegion) {
    list.sort((a, b) => a.localeCompare(b));
    countiesByRegion.set(region, list);
  }

  return {
    trusts,
    nonTrustOrgs,
    icbs,
    nations,
    regions,
    regionsByNation,
    counties,
    countiesGeoJson,
    icbGeoJson,
    ukOutlineGeoJson,
    countiesByRegion,
    trustCountByNation: countByNation(trusts),
    mergerFile,
    settings,
  };
}
