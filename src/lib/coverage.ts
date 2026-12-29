import type { MeStatus, TerritoryRollup, TrustRecord } from '../types/territory';

export const ME_STATUS_COLORS: Record<MeStatus, string> = {
  'AD + ME': '#0d9488',
  'AD only': '#059669',
  'ME only': '#2563eb',
  'Non-trust customer': '#7c3aed',
  Whitespace: '#94a3b8',
  Lapsed: '#d97706',
};

export function isNonTrustOrg(t: TrustRecord): boolean {
  return t.orgType.length > 0;
}

export function hasExpiredProducts(t: TrustRecord): boolean {
  return t.expiredProducts.length > 0;
}

export function isCustomer(meStatus: MeStatus): boolean {
  return meStatus !== 'Whitespace' && meStatus !== 'Lapsed';
}

export function isWhitespace(meStatus: MeStatus): boolean {
  return meStatus === 'Whitespace';
}

export function isLapsed(meStatus: MeStatus): boolean {
  return meStatus === 'Lapsed';
}

export function meStatusColor(meStatus: MeStatus): string {
  return ME_STATUS_COLORS[meStatus];
}

export function penetrationPct(customers: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((customers / total) * 100);
}

/** Rollup for NHS trusts only — excludes non-trust organisations. */
export function computeRollup(trusts: TrustRecord[]): TerritoryRollup {
  let allCustomers = 0;
  let adOnly = 0;
  let meOnlyNonAd = 0;
  let adAndMe = 0;
  let whitespace = 0;
  let lapsed = 0;
  for (const t of trusts) {
    if (isNonTrustOrg(t)) continue;
    switch (t.meStatus) {
      case 'AD + ME':
        allCustomers += 1;
        adAndMe += 1;
        break;
      case 'AD only':
        allCustomers += 1;
        adOnly += 1;
        break;
      case 'ME only':
        allCustomers += 1;
        meOnlyNonAd += 1;
        break;
      case 'Non-trust customer':
        break;
      case 'Whitespace':
        whitespace += 1;
        break;
      case 'Lapsed':
        lapsed += 1;
        break;
    }
  }
  return {
    totalTrusts: trusts.filter((t) => !isNonTrustOrg(t)).length,
    allCustomers,
    adOnly,
    meOnlyNonAd,
    adAndMe,
    whitespace,
    lapsed,
  };
}

export function countNonTrustCustomers(orgs: TrustRecord[]): number {
  return orgs.filter((t) => isNonTrustOrg(t) && isCustomer(t.meStatus)).length;
}

/**
 * Choropleth fill from customer penetration (0–100). Each band gets its own
 * distinct (but muted) hue so the five levels are easy to tell apart at a
 * glance — grey → sky → green → gold → coral, cool-to-warm as penetration rises.
 */
export function penetrationFillColor(pct: number): string {
  if (pct <= 0) return '#e5e8ec'; // none — neutral grey
  if (pct < 25) return '#a9d3e0'; // sky
  if (pct < 50) return '#7cc0a4'; // green
  if (pct < 75) return '#e6bd6b'; // gold
  return '#d67f68'; // coral — strongest penetration
}

/**
 * User-facing labels for coverage segments. The stored values ('AD + ME',
 * 'AD only', 'ME only') drive the filters and stay unchanged; AD shows as
 * "Identity" and ME as "IT operations".
 */
export const COVERAGE_STATUS_LABEL: Record<MeStatus, string> = {
  'AD + ME': 'Identity and IT operations customer',
  'AD only': 'Identity customer',
  'ME only': 'IT operations customer (no identity)',
  'Non-trust customer': 'Non-trust customers (NHS England)',
  Whitespace: 'Not a customer',
  Lapsed: 'Former customer (lapsed)',
};

export const COVERAGE_STATUS_SHORT: Record<MeStatus, string> = {
  'AD + ME': 'Identity + IT ops',
  'AD only': 'Identity',
  'ME only': 'IT ops (no identity)',
  'Non-trust customer': 'Non-trust',
  Whitespace: 'None',
  Lapsed: 'Lapsed',
};

export function coverageStatusLabel(status: MeStatus): string {
  return COVERAGE_STATUS_LABEL[status];
}

export const COVERAGE_FILTER_LABEL: Record<
  import('../types/territory').CustomerFilterMode,
  string
> = {
  all: 'All',
  customers: 'All customers',
  ad_any: 'All identity customers',
  me_any: 'All IT operations customers',
  ad_only: 'Only identity (no IT operations)',
  me_only: 'Only IT operations (no identity)',
  both: 'Both identity and IT operations',
  whitespace: 'Not a customer',
  lapsed: 'Former customer (lapsed)',
  has_expired: 'Has expired products',
};

export const ROLLUP_STAT_LABEL = {
  totalTrusts: 'Total',
  allCustomers: 'Customers',
  adAndMe: 'Identity and IT operations',
  meOnlyNonAd: 'IT operations (no identity)',
  whitespace: 'Not a customer',
  lapsed: 'Former customer',
} as const;

export function matchesCoverageFilter(
  t: TrustRecord,
  mode: import('../types/territory').CustomerFilterMode,
): boolean {
  const s = t.meStatus;
  // Derived from meStatus (the AD/ME segment), so the same logic applies to
  // trusts and non-trust orgs alike — both carry a real AD/ME status.
  const hasAd = s === 'AD + ME' || s === 'AD only';
  const hasMe = s === 'AD + ME' || s === 'ME only';
  switch (mode) {
    case 'all':
      return true;
    case 'customers':
      return isCustomer(s);
    case 'ad_any':
      return hasAd;
    case 'me_any':
      return hasMe;
    case 'ad_only':
      return s === 'AD only';
    case 'me_only':
      return s === 'ME only';
    case 'both':
      return s === 'AD + ME';
    case 'whitespace':
      return isWhitespace(s);
    case 'lapsed':
      return isLapsed(s);
    case 'has_expired':
      return hasExpiredProducts(t);
  }
}
