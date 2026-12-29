import type { Nation } from './nation';

/** Display order for the seven NHS England regions (matches CSV values). */
export const REGION_ORDER_ENGLAND = [
  'London',
  'North West',
  'North East and Yorkshire',
  'Midlands',
  'East of England',
  'South East',
  'South West',
] as const;

/** @deprecated Use REGION_ORDER_ENGLAND */
export const REGION_ORDER = REGION_ORDER_ENGLAND;

export const REGION_ORDER_WALES = [
  'North Wales',
  'Mid Wales',
  'South West Wales',
  'South Wales',
  'South East Wales',
  'All Wales',
] as const;

export const REGION_ORDER_SCOTLAND = [
  'West of Scotland',
  'East of Scotland',
  'North of Scotland',
  'National',
] as const;

const ORDER_BY_NATION: Record<Nation, readonly string[]> = {
  England: REGION_ORDER_ENGLAND,
  Wales: REGION_ORDER_WALES,
  Scotland: REGION_ORDER_SCOTLAND,
};

export function sortRegionsForNation(
  nation: Nation,
  regionSet: Set<string>,
): string[] {
  const ordered: string[] = [];
  for (const r of ORDER_BY_NATION[nation]) {
    if (regionSet.has(r)) ordered.push(r);
  }
  for (const r of regionSet) {
    if (!ordered.includes(r)) ordered.push(r);
  }
  return ordered;
}

export function sortRegionsAllNations(
  trusts: { nation: Nation; region: string }[],
): string[] {
  const byNation = new Map<Nation, Set<string>>();
  for (const t of trusts) {
    const set = byNation.get(t.nation) ?? new Set();
    set.add(t.region);
    byNation.set(t.nation, set);
  }
  const out: string[] = [];
  for (const nation of ['England', 'Wales', 'Scotland'] as Nation[]) {
    const set = byNation.get(nation);
    if (set) out.push(...sortRegionsForNation(nation, set));
  }
  return out;
}
