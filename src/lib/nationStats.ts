import { computeRollup, isCustomer, isNonTrustOrg, penetrationPct } from './coverage';
import { NHS_LABEL, type Nation } from './nation';
import type { TrustRecord } from '../types/territory';

export interface NationOverviewStat {
  nation: Nation;
  label: string;
  /** Trusts + non-trust orgs (England only has a non-trust layer). */
  totalOrganisations: number;
  organisationCustomers: number;
  organisationNotCustomers: number;
  /** NHS trusts / health boards in the primary dataset (excludes England non-trust). */
  totalTrusts: number;
  trustCustomers: number;
  trustPenetrationPct: number;
  /** England only — ICBs, legacy CCGs, CSUs, etc. */
  nonTrustOrganisations: number;
  nonTrustCustomers: number;
}

function trustPoolForNation(trusts: TrustRecord[], nation: Nation): TrustRecord[] {
  return trusts.filter((t) => t.nation === nation && !isNonTrustOrg(t));
}

function countNotCustomers(records: TrustRecord[]): number {
  return records.filter((t) => !isCustomer(t.coverageStatus)).length;
}

export function computeNationOverview(
  trusts: TrustRecord[],
  nonTrustOrgs: TrustRecord[],
  nation: Nation,
): NationOverviewStat {
  const pool = trustPoolForNation(trusts, nation);
  const rollup = computeRollup(pool);

  const nationNonTrust =
    nation === 'England'
      ? nonTrustOrgs.filter((o) => o.nation === 'England')
      : [];
  const nonTrustCustomers = nationNonTrust.filter((o) => o.isCustomer).length;

  const organisationCustomers = rollup.allCustomers + nonTrustCustomers;
  const organisationNotCustomers =
    countNotCustomers(pool) + countNotCustomers(nationNonTrust);

  return {
    nation,
    label: NHS_LABEL[nation],
    totalOrganisations: pool.length + nationNonTrust.length,
    organisationCustomers,
    organisationNotCustomers,
    totalTrusts: rollup.totalTrusts,
    trustCustomers: rollup.allCustomers,
    trustPenetrationPct: penetrationPct(rollup.allCustomers, rollup.totalTrusts),
    nonTrustOrganisations: nationNonTrust.length,
    nonTrustCustomers,
  };
}

export function computeAllNationOverviews(
  trusts: TrustRecord[],
  nonTrustOrgs: TrustRecord[],
  nations: Nation[],
): NationOverviewStat[] {
  return nations.map((n) => computeNationOverview(trusts, nonTrustOrgs, n));
}
