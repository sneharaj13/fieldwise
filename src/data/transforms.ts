import { matchesCoverageFilter } from '../lib/coverage';
import { channelBucket } from '../lib/channel';
import type { Nation } from '../lib/nation';
import type {
  CustomerFilterMode,
  TerritoryBundle,
  TrustRecord,
} from '../types/territory';

export type GeographicFilterOpts = {
  nation: Nation | null;
  region: string | null;
  county: string | null;
  icbCode: string | null;
  coverage: CustomerFilterMode;
};

export function filterTrusts(
  trusts: TrustRecord[],
  opts: GeographicFilterOpts & {
    products: string[];
    trustTypes: string[];
    channels: string[];
    partners: string[];
    distributors: string[];
  },
): TrustRecord[] {
  return trusts.filter((t) => {
    if (
      !inGeographicScope(
        t,
        opts.nation,
        opts.region,
        opts.county,
        opts.icbCode,
      )
    ) {
      return false;
    }
    if (!matchesCoverageFilter(t, opts.coverage)) return false;
    if (opts.products.length > 0) {
      const tp = [...t.identityProducts, ...t.itOpsProducts];
      if (!opts.products.some((p) => tp.includes(p))) return false;
    }
    if (opts.trustTypes.length > 0 && !opts.trustTypes.includes(t.trustType)) {
      return false;
    }
    if (opts.channels.length > 0 && !opts.channels.includes(channelBucket(t))) {
      return false;
    }
    if (opts.partners.length > 0 && !opts.partners.includes(t.reseller.trim())) {
      return false;
    }
    if (
      opts.distributors.length > 0 &&
      !opts.distributors.includes(t.distributor.trim())
    ) {
      return false;
    }
    return true;
  });
}

function inGeographicScope(
  t: TrustRecord,
  nation: Nation | null,
  region: string | null,
  county: string | null,
  icbCode: string | null,
): boolean {
  if (nation && t.nation !== nation) return false;
  if (region && t.region !== region) return false;
  if (county && t.county !== county) return false;
  if (icbCode && t.icbCode !== icbCode) return false;
  return true;
}

export function trustsInScope(
  bundle: TerritoryBundle,
  nation: Nation | null,
  region: string | null,
  county: string | null,
  icbCode: string | null,
): TrustRecord[] {
  return bundle.trusts.filter((t) =>
    inGeographicScope(t, nation, region, county, icbCode),
  );
}

export function nonTrustInScope(
  bundle: TerritoryBundle,
  nation: Nation | null,
  region: string | null,
  county: string | null,
  icbCode: string | null,
): TrustRecord[] {
  return bundle.nonTrustOrgs.filter((t) =>
    inGeographicScope(t, nation, region, county, icbCode),
  );
}

export function countiesForRegion(
  bundle: TerritoryBundle,
  region: string | null,
): string[] {
  if (!region) return bundle.counties;
  return bundle.countiesByRegion.get(region) ?? [];
}

export function icbsForRegion(
  bundle: TerritoryBundle,
  region: string | null,
): typeof bundle.icbs {
  if (!region) return bundle.icbs;
  return bundle.icbs.filter((i) => i.region === region);
}

export function uniqueProducts(trusts: TrustRecord[]): string[] {
  const s = new Set<string>();
  for (const t of trusts) {
    for (const p of t.identityProducts) s.add(p);
    for (const p of t.itOpsProducts) s.add(p);
  }
  return [...s].sort();
}

export function uniqueTrustTypes(trusts: TrustRecord[]): string[] {
  const s = new Set<string>();
  for (const t of trusts) {
    if (t.trustType) s.add(t.trustType);
  }
  return [...s].sort();
}
