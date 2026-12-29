import type { CoverageStatus } from '../types/territory';

const CSV_COVERAGE_STATUSES: readonly CoverageStatus[] = [
  'Both',
  'Identity only',
  'IT ops only',
  'Non-trust customer',
  'Whitespace',
  'Lapsed',
];

export function parseIsCustomer(raw: string): boolean {
  const v = raw.trim().toUpperCase();
  return v === 'Y' || v === 'YES';
}

/** Prefer explicit CSV coverage_status when valid; otherwise derive from products. */
export function resolveCoverageStatus(
  rawStatus: string,
  isCustomerFlag: boolean,
  identityProductCount: number,
  itOpsProductCount: number,
  identityProducts: string[],
  itOpsProducts: string[],
): CoverageStatus {
  const s = rawStatus.trim();
  if ((CSV_COVERAGE_STATUSES as readonly string[]).includes(s)) {
    return s as CoverageStatus;
  }
  if (s === 'Customer') return 'Non-trust customer';

  const hasIdentity = identityProductCount > 0 || identityProducts.length > 0;
  const hasItOps = itOpsProductCount > 0 || itOpsProducts.length > 0;
  if (hasIdentity && hasItOps) return 'Both';
  if (hasIdentity) return 'Identity only';
  if (hasItOps) return 'IT ops only';
  if (isCustomerFlag) return 'Non-trust customer';
  return 'Whitespace';
}
