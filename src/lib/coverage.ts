import type { CoverageStatus, TerritoryRollup, TrustRecord } from '../types/territory';

export const COVERAGE_STATUS_COLORS: Record<CoverageStatus, string> = {
  Both: '#0d9488',
  'Identity only': '#059669',
  'IT ops only': '#2563eb',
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

export function isCustomer(coverageStatus: CoverageStatus): boolean {
  return coverageStatus !== 'Whitespace' && coverageStatus !== 'Lapsed';
}

export function isWhitespace(coverageStatus: CoverageStatus): boolean {
  return coverageStatus === 'Whitespace';
}

export function isLapsed(coverageStatus: CoverageStatus): boolean {
  return coverageStatus === 'Lapsed';
}

export function coverageStatusColor(coverageStatus: CoverageStatus): string {
  return COVERAGE_STATUS_COLORS[coverageStatus];
}

export function penetrationPct(customers: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((customers / total) * 100);
}

/** Rollup for NHS trusts only — excludes non-trust organisations. */
export function computeRollup(trusts: TrustRecord[]): TerritoryRollup {
  let allCustomers = 0;
  let identityOnly = 0;
  let itOpsOnly = 0;
  let adAndMe = 0;
  let whitespace = 0;
  let lapsed = 0;
  for (const t of trusts) {
    if (isNonTrustOrg(t)) continue;
    switch (t.coverageStatus) {
      case 'Both':
        allCustomers += 1;
        adAndMe += 1;
        break;
      case 'Identity only':
        allCustomers += 1;
        identityOnly += 1;
        break;
      case 'IT ops only':
        allCustomers += 1;
        itOpsOnly += 1;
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
    identityOnly,
    itOpsOnly,
    adAndMe,
    whitespace,
    lapsed,
  };
}

export function countNonTrustCustomers(orgs: TrustRecord[]): number {
  return orgs.filter((t) => isNonTrustOrg(t) && isCustomer(t.coverageStatus)).length;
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
 * User-facing labels for coverage segments. The stored values ('Both',
 * 'Identity only', 'IT ops only') drive the filters; these are the
 * words people see for them.
 */
export const COVERAGE_STATUS_LABEL: Record<CoverageStatus, string> = {
  Both: 'Identity and IT operations customer',
  'Identity only': 'Identity customer',
  'IT ops only': 'IT operations customer (no identity)',
  'Non-trust customer': 'Non-trust customers (NHS England)',
  Whitespace: 'Not a customer',
  Lapsed: 'Former customer (lapsed)',
};

export const COVERAGE_STATUS_SHORT: Record<CoverageStatus, string> = {
  Both: 'Identity + IT ops',
  'Identity only': 'Identity',
  'IT ops only': 'IT ops (no identity)',
  'Non-trust customer': 'Non-trust',
  Whitespace: 'None',
  Lapsed: 'Lapsed',
};

export function coverageStatusLabel(status: CoverageStatus): string {
  return COVERAGE_STATUS_LABEL[status];
}

export const COVERAGE_FILTER_LABEL: Record<
  import('../types/territory').CustomerFilterMode,
  string
> = {
  all: 'All',
  customers: 'All customers',
  identity_any: 'All identity customers',
  it_ops_any: 'All IT operations customers',
  identity_only: 'Only identity (no IT operations)',
  it_ops_only: 'Only IT operations (no identity)',
  both: 'Both identity and IT operations',
  whitespace: 'Not a customer',
  lapsed: 'Former customer (lapsed)',
  has_expired: 'Has expired products',
};

export const ROLLUP_STAT_LABEL = {
  totalTrusts: 'Total',
  allCustomers: 'Customers',
  adAndMe: 'Identity and IT operations',
  itOpsOnly: 'IT operations (no identity)',
  whitespace: 'Not a customer',
  lapsed: 'Former customer',
} as const;

export function matchesCoverageFilter(
  t: TrustRecord,
  mode: import('../types/territory').CustomerFilterMode,
): boolean {
  const s = t.coverageStatus;
  // Derived from coverageStatus (the product families), so the same logic applies to
  // trusts and non-trust orgs alike — both carry a real status.
  const hasIdentity = s === 'Both' || s === 'Identity only';
  const hasItOps = s === 'Both' || s === 'IT ops only';
  switch (mode) {
    case 'all':
      return true;
    case 'customers':
      return isCustomer(s);
    case 'identity_any':
      return hasIdentity;
    case 'it_ops_any':
      return hasItOps;
    case 'identity_only':
      return s === 'Identity only';
    case 'it_ops_only':
      return s === 'IT ops only';
    case 'both':
      return s === 'Both';
    case 'whitespace':
      return isWhitespace(s);
    case 'lapsed':
      return isLapsed(s);
    case 'has_expired':
      return hasExpiredProducts(t);
  }
}
