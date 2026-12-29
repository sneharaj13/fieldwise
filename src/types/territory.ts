/** Core domain types — kept UI-free so the data layer can be swapped. */

import type { Nation } from '../lib/nation';

export type { Nation };

export type EntityId = string;

export type CoverageStatus =
  | 'Both'
  | 'Identity only'
  | 'IT ops only'
  | 'Non-trust customer'
  | 'Whitespace'
  | 'Lapsed';

export type CustomerFilterMode =
  | 'all'
  | 'customers'
  | 'identity_any' // any identity product (Both or Identity only)
  | 'it_ops_any' // any IT operations product (Both or IT ops only)
  | 'identity_only' // identity without IT operations
  | 'it_ops_only' // IT operations without identity
  | 'both' // both families
  | 'whitespace'
  | 'lapsed'
  | 'has_expired';

export type MapGeographyMode = 'county' | 'icb';

/** How trust dots are coloured: by customer coverage, or by merger urgency. */
export type DotColorMode = 'coverage' | 'merger';

/** Which organisations appear on the map and in lists. */
export type EntityKindFilter = 'all' | 'trusts' | 'non_trust';

/**
 * Merger lifecycle stage, derived from the curated status text:
 *   active   — a group is live or a merger is in progress (engage)
 *   complete — the merger is done / entity formed (reference & integrate)
 *   onhold   — de-escalated, paused, or watch-only (deprioritise)
 */
export type MergerUrgency = 'active' | 'complete' | 'onhold';

/** The seven curated merger signals; each value is 'YES' | 'Partial' | 'No' | ''. */
export interface MergerSignals {
  sharedCEO: string;
  collab: string;
  cqc: string;
  fin: string;
  board: string;
  icb: string;
  it: string;
}

/**
 * Curated merger intelligence for a trust — static human research, refreshed by
 * re-running scripts/build_merger_signals.py against the source spreadsheet.
 */
export interface MergerIntel {
  group: string;
  score: number;
  maxScore: number;
  /** Raw status text from the sheet (e.g. URGENT, HIGH, WATCH, COMPLETE). */
  status: string;
  urgency: MergerUrgency;
  /** Free-text outreach timing (e.g. "ENGAGE THIS WEEK"). */
  urgencyText: string;
  groupCEO: string;
  mergerDate: string;
  latestIntel: string;
  signals: MergerSignals;
}

/** One row of the raw merger-signals dataset (bundled JSON). */
export interface RawMergerRecord {
  trust: string;
  mergerGroup?: string;
  score: number;
  status?: string;
  urgencyText?: string;
  groupCEO?: string;
  mergerDate?: string;
  latestIntel?: string;
  signals?: Partial<MergerSignals>;
}

/** The raw merger-signals payload, as bundled in merger_signals.json. */
export interface RawMergerFile {
  generated_at?: string;
  max_score?: number;
  trusts?: RawMergerRecord[];
}

export interface TrustRecord {
  id: EntityId;
  odsCode: string;
  trustName: string;
  trustType: string;
  nation: Nation;
  region: string;
  county: string;
  icbCode: string;
  icbName: string;
  partnerIcbs: string[];
  partnerIcbCount: number;
  postcode: string;
  coordPrecision: string;
  isCustomer: boolean;
  coverageStatus: CoverageStatus;
  identityProductCount: number;
  itOpsProductCount: number;
  totalProducts: number;
  identityProducts: string[];
  itOpsProducts: string[];
  earliestExpiry: string;
  latestExpiry: string;
  /** Legacy free-text field — export only. */
  resellers: string;
  purchaseType: string;
  expiredProducts: string[];
  expiredProductDates: string;
  /** Internal audit trail — not shown in UI. */
  changeLog: string;
  channelType: string;
  distributor: string;
  /** Structured reseller name (CSV column `reseller`). */
  reseller: string;
  kam: string;
  /** ICB, CSU, Former CCG, etc. — empty for standard NHS trusts. */
  orgType: string;
  mappingNote: string;
  lat: number;
  lng: number;
}

export interface IcbRecord {
  icbCode: string;
  icbName: string;
  nation: Nation;
  region: string;
  onsCode: string;
}

export interface IcbFeatureProperties {
  ICB26CD: string;
  ICB26NM: string;
  icb_code: string;
  icb_name: string;
}

export interface IcbFeature {
  type: 'Feature';
  properties: IcbFeatureProperties;
  geometry: {
    type: string;
    coordinates: unknown;
  };
}

export interface IcbFeatureCollection {
  type: 'FeatureCollection';
  features: IcbFeature[];
}

export interface CountyFeatureProperties {
  county: string;
}

export interface CountyFeature {
  type: 'Feature';
  properties: CountyFeatureProperties;
  geometry: {
    type: string;
    coordinates: unknown;
  };
}

export interface CountyFeatureCollection {
  type: 'FeatureCollection';
  features: CountyFeature[];
}

export interface TerritoryBundle {
  trusts: TrustRecord[];
  /** ICBs, CSUs, legacy CCG/ICB customers — not included in trust rollups. */
  nonTrustOrgs: TrustRecord[];
  icbs: IcbRecord[];
  nations: Nation[];
  regions: string[];
  regionsByNation: Map<Nation, string[]>;
  counties: string[];
  countiesGeoJson: CountyFeatureCollection;
  icbGeoJson: IcbFeatureCollection;
  /** UK coastline for the background map (land polygon only). */
  ukOutlineGeoJson: GeoJSON.FeatureCollection;
  countiesByRegion: Map<string, string[]>;
  trustCountByNation: Record<Nation, number>;
  /** Bundled merger-signals dataset (the default), or null if unavailable. */
  mergerFile: RawMergerFile | null;
  /** Snapshot date and notice, from settings.json. */
  settings: import('../data/loadTerritory').DataSettings;
}

export type Selection =
  | { kind: 'region'; name: string }
  | { kind: 'county'; name: string }
  | { kind: 'icb'; icbCode: string }
  | { kind: 'trust'; id: EntityId }
  | { kind: 'non_trust_group'; icbCode: string; memberIds: EntityId[] }
  | null;

export interface TerritoryRollup {
  totalTrusts: number;
  allCustomers: number;
  identityOnly: number;
  itOpsOnly: number;
  adAndMe: number;
  whitespace: number;
  lapsed: number;
}

export interface IcbRollup extends TerritoryRollup {
  icbCode: string;
  icbName: string;
  region: string;
  penetrationPct: number;
}
