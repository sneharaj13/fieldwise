import { MERGER_MAX_SCORE, normalizeTrustName, urgencyFromStatus } from '../lib/merger';
import type {
  MergerIntel,
  MergerSignals,
  MergerUrgency,
  RawMergerFile,
  TrustRecord,
} from '../types/territory';

export interface MergerIndex {
  /** Merger intel keyed by trust id (only trusts that matched a merger row). */
  byId: Map<string, MergerIntel>;
  /** ISO timestamp the dataset was generated; null if unavailable. */
  generatedAt: string | null;
  matched: number;
  /** Merger-row trust names that did not match any trust (for diagnostics). */
  unmatched: string[];
}

const EMPTY: MergerIndex = { byId: new Map(), generatedAt: null, matched: 0, unmatched: [] };

/**
 * Join the bundled merger dataset onto trusts by normalised name. Pure —
 * returns a fresh index, mutates nothing.
 */
export function buildMergerIndex(
  trusts: TrustRecord[],
  file: RawMergerFile | null,
): MergerIndex {
  if (!file) return EMPTY;

  const byName = new Map<string, TrustRecord>();
  for (const t of trusts) byName.set(normalizeTrustName(t.trustName), t);

  const maxScore = file.max_score ?? MERGER_MAX_SCORE;
  const records = file.trusts ?? [];
  const byId = new Map<string, MergerIntel>();
  const unmatched: string[] = [];

  for (const rec of records) {
    const trust = byName.get(normalizeTrustName(rec.trust));
    if (!trust) {
      unmatched.push(rec.trust);
      continue;
    }
    const status = rec.status ?? '';
    byId.set(trust.id, {
      group: rec.mergerGroup ?? '',
      score: rec.score,
      maxScore,
      status,
      urgency: urgencyFromStatus(status, rec.score),
      urgencyText: rec.urgencyText ?? '',
      groupCEO: rec.groupCEO ?? '',
      mergerDate: rec.mergerDate ?? '',
      latestIntel: rec.latestIntel ?? '',
      signals: {
        sharedCEO: rec.signals?.sharedCEO ?? '',
        collab: rec.signals?.collab ?? '',
        cqc: rec.signals?.cqc ?? '',
        fin: rec.signals?.fin ?? '',
        board: rec.signals?.board ?? '',
        icb: rec.signals?.icb ?? '',
        it: rec.signals?.it ?? '',
      },
    });
  }

  if (unmatched.length > 0) {
    console.warn(
      `Merger intel: ${byId.size} of ${records.length} rows matched. ` +
        `${unmatched.length} unmatched (name mismatch vs trust list): ${unmatched.join('; ')}`,
    );
  }

  return { byId, generatedAt: file.generated_at ?? null, matched: byId.size, unmatched };
}

export interface MergerGroupMember {
  id: string;
  trustName: string;
  lat: number;
  lng: number;
}

/** A merger group with its member trusts and centroid, for drawing connections. */
export interface MergerGroupView {
  name: string;
  members: MergerGroupMember[];
  /** [lat, lng] average of the members — the hub the connection lines meet at. */
  centroid: [number, number];
  urgency: MergerUrgency;
  status: string;
  score: number;
  maxScore: number;
  groupCEO: string;
  mergerDate: string;
  latestIntel: string;
  signals: MergerSignals;
}

/**
 * Group the matched trusts by merger group, with member coordinates and a
 * centroid, so the map can draw "who is merging with whom" as connected lines.
 * Groups are sorted most-urgent/highest-score first.
 */
export function buildMergerGroups(
  trusts: TrustRecord[],
  index: MergerIndex,
): MergerGroupView[] {
  const trustById = new Map(trusts.map((t) => [t.id, t]));
  const groups = new Map<string, MergerGroupView>();

  for (const [trustId, intel] of index.byId) {
    const trust = trustById.get(trustId);
    if (!trust) continue;
    const key = intel.group || trust.trustName;
    let group = groups.get(key);
    if (!group) {
      group = {
        name: key,
        members: [],
        centroid: [0, 0],
        urgency: intel.urgency,
        status: intel.status,
        score: intel.score,
        maxScore: intel.maxScore,
        groupCEO: intel.groupCEO,
        mergerDate: intel.mergerDate,
        latestIntel: intel.latestIntel,
        signals: intel.signals,
      };
      groups.set(key, group);
    }
    group.members.push({
      id: trust.id,
      trustName: trust.trustName,
      lat: trust.lat,
      lng: trust.lng,
    });
  }

  const out = [...groups.values()];
  for (const g of out) {
    const n = g.members.length;
    g.centroid = [
      g.members.reduce((s, m) => s + m.lat, 0) / n,
      g.members.reduce((s, m) => s + m.lng, 0) / n,
    ];
  }
  const rank: Record<MergerUrgency, number> = { active: 0, complete: 1, onhold: 2 };
  out.sort((a, b) => rank[a.urgency] - rank[b.urgency] || b.score - a.score);
  return out;
}
