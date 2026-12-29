import type { TrustRecord } from '../types/territory';

/**
 * Normalised commercial channel for a trust.
 *
 * Derived from the CSV `purchase_type` column (best populated of the channel
 * fields — ~99 of 123 customers). Raw values seen: "Direct", "Reseller",
 * "Direct, Reseller", "Direct; Reseller", "Direct; Direct, Reseller".
 * A value mentioning both routes collapses to "Mixed". Blank → null
 * ("Not recorded"), which is the case for non-customers and a handful of
 * customers with no channel captured.
 */
export type Channel = 'Direct' | 'Reseller' | 'Mixed';

/**
 * Bucket label used when a trust has no channel recorded. This is NOT a filter
 * option — channel only describes how a *customer* was sold, and the blank
 * bucket is dominated by non-customers. `channelBucket` still returns it so a
 * trust without a recorded channel never matches a Direct/Reseller/Mixed tick.
 */
export const CHANNEL_NOT_RECORDED = 'Not recorded';

/** Filter options, in display order. Customer channels only. */
export const CHANNEL_OPTIONS: string[] = ['Direct', 'Reseller', 'Mixed'];

export function channelOf(t: TrustRecord): Channel | null {
  const raw = t.purchaseType.trim().toLowerCase();
  if (!raw) return null;
  const hasDirect = raw.includes('direct');
  const hasReseller = raw.includes('reseller');
  if (hasDirect && hasReseller) return 'Mixed';
  if (hasDirect) return 'Direct';
  if (hasReseller) return 'Reseller';
  return null;
}

/** Channel value used for filtering — never null, so it can match an option. */
export function channelBucket(t: TrustRecord): string {
  return channelOf(t) ?? CHANNEL_NOT_RECORDED;
}

/** Distinct reseller/partner names (structured `reseller` column), sorted. */
export function uniquePartners(trusts: TrustRecord[]): string[] {
  const s = new Set<string>();
  for (const t of trusts) {
    const name = t.reseller.trim();
    if (name) s.add(name);
  }
  return [...s].sort((a, b) => a.localeCompare(b));
}

/**
 * Distinct distributor names (structured `distributor` column), sorted.
 * The distributor tier sits behind the reseller (distributor → reseller →
 * customer).
 */
export function uniqueDistributors(trusts: TrustRecord[]): string[] {
  const s = new Set<string>();
  for (const t of trusts) {
    const name = t.distributor.trim();
    if (name) s.add(name);
  }
  return [...s].sort((a, b) => a.localeCompare(b));
}
