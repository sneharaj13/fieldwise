import type { MeStatus } from '../types/territory';

const CSV_ME_STATUSES: readonly MeStatus[] = [
  'AD + ME',
  'AD only',
  'ME only',
  'Non-trust customer',
  'Whitespace',
  'Lapsed',
];

export function parseIsCustomer(raw: string): boolean {
  const v = raw.trim().toUpperCase();
  return v === 'Y' || v === 'YES';
}

/** Prefer explicit CSV me_status when valid; otherwise derive from products. */
export function resolveMeStatus(
  rawStatus: string,
  isCustomerFlag: boolean,
  adProductCount: number,
  meProductCount: number,
  adProducts: string[],
  meProducts: string[],
): MeStatus {
  const s = rawStatus.trim();
  if ((CSV_ME_STATUSES as readonly string[]).includes(s)) {
    return s as MeStatus;
  }
  if (s === 'Customer') return 'Non-trust customer';

  const hasAd = adProductCount > 0 || adProducts.length > 0;
  const hasMe = meProductCount > 0 || meProducts.length > 0;
  if (hasAd && hasMe) return 'AD + ME';
  if (hasAd) return 'AD only';
  if (hasMe) return 'ME only';
  if (isCustomerFlag) return 'Non-trust customer';
  return 'Whitespace';
}
