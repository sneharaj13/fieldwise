import type { TrustRecord } from '../types/territory';
import { countNonTrustMapLocations } from './nonTrustMapGroups';

export interface NonTrustCounts {
  /** Distinct customer organisations (rows in CSV). */
  organisations: number;
  /** Distinct map pin locations (shared ICB centroids count once). */
  mapLocations: number;
}

export function nonTrustCounts(orgs: TrustRecord[]): NonTrustCounts {
  return {
    organisations: orgs.length,
    mapLocations: countNonTrustMapLocations(orgs),
  };
}
