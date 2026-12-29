import type { TrustRecord } from '../types/territory';

export interface NonTrustMapGroup {
  key: string;
  icbCode: string;
  icbName: string;
  lat: number;
  lng: number;
  members: TrustRecord[];
}

function groupKey(org: TrustRecord): string {
  return `${org.icbCode}|${org.lat.toFixed(5)}|${org.lng.toFixed(5)}`;
}

function isIntegratedLegacyCluster(members: TrustRecord[]): boolean {
  return (
    members.length > 1 &&
    members.every(
      (m) => m.orgType === 'Former CCG' || m.orgType === 'Former ICB',
    )
  );
}

/**
 * One pin per location, except Former CCG/ICB pairs at the same centroid
 * (two legacy accounts integrated under one ICB) share a single pin.
 */
export function groupNonTrustForMap(orgs: TrustRecord[]): NonTrustMapGroup[] {
  const byLocation = new Map<string, TrustRecord[]>();
  for (const org of orgs) {
    const key = groupKey(org);
    const list = byLocation.get(key) ?? [];
    list.push(org);
    byLocation.set(key, list);
  }

  const out: NonTrustMapGroup[] = [];
  for (const [locationKey, members] of byLocation) {
    members.sort((a, b) => a.trustName.localeCompare(b.trustName));
    const sample = members[0]!;

    if (isIntegratedLegacyCluster(members)) {
      out.push({
        key: locationKey,
        icbCode: sample.icbCode,
        icbName: sample.icbName,
        lat: sample.lat,
        lng: sample.lng,
        members,
      });
      continue;
    }

    for (const org of members) {
      out.push({
        key: org.id,
        icbCode: org.icbCode,
        icbName: org.icbName,
        lat: org.lat,
        lng: org.lng,
        members: [org],
      });
    }
  }

  return out.sort((a, b) => a.icbName.localeCompare(b.icbName));
}

export function countNonTrustMapLocations(orgs: TrustRecord[]): number {
  return groupNonTrustForMap(orgs).length;
}
