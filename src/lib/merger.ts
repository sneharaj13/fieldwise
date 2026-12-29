import type { MergerSignals, MergerUrgency } from '../types/territory';

/** Max possible merger score (7 signals, weighted). */
export const MERGER_MAX_SCORE = 12;

/** The 7 merger signals in display order, with human labels. */
export const MERGER_SIGNAL_LABELS: { key: keyof MergerSignals; label: string }[] = [
  { key: 'sharedCEO', label: 'Shared CEO' },
  { key: 'collab', label: 'Provider collab' },
  { key: 'cqc', label: 'Regulator review' },
  { key: 'fin', label: 'Budget pressure' },
  { key: 'board', label: 'Board papers' },
  { key: 'icb', label: 'ICB plan' },
  { key: 'it', label: 'Shared IT' },
];

/**
 * Map the curated status text to a lifecycle stage.
 *   complete — COMPLETE / TRANSFER COMPLETE / NEW ENTITY (entity now formed)
 *   onhold   — DE-ESCALATED / WATCH / PAUSED (deprioritise)
 *   active   — everything else: GROUP LIVE, MERGER IN PROCESS, PHASED, …
 */
export function urgencyFromStatus(status: string, _score: number): MergerUrgency {
  const s = status.toUpperCase();
  if (/COMPLETE|TRANSFER COMPLETE|NEW ENTITY/.test(s)) return 'complete';
  if (/DE-?ESCALAT|WATCH|PAUSED|ON HOLD/.test(s)) return 'onhold';
  return 'active';
}

/**
 * Stage palette — calm, muted, harmonious rather than saturated/neon:
 *   warm clay = active (act) · muted teal = complete (done) · soft grey = on hold.
 */
export function urgencyColor(urgency: MergerUrgency): string {
  switch (urgency) {
    case 'active':
      return '#c15f3c'; // warm clay — a merger is live, engage
    case 'complete':
      return '#5f8a8c'; // muted teal — merged, reference/integrate
    case 'onhold':
      return '#98a2ad'; // soft grey — de-escalated / watch
  }
}

export function urgencyLabel(urgency: MergerUrgency): string {
  switch (urgency) {
    case 'active':
      return 'Merging now';
    case 'complete':
      return 'Already merged';
    case 'onhold':
      return 'Paused';
  }
}

/** Short plain-English meaning shown beside each legend/filter entry. */
export function urgencyMeaning(urgency: MergerUrgency): string {
  switch (urgency) {
    case 'active':
      return 'joining up';
    case 'complete':
      return 'recently combined';
    case 'onhold':
      return 'stalled or watching';
  }
}

/**
 * Translate the curated status jargon into plain English for display.
 * Falls back to a tidied version of the raw text if unrecognised.
 */
export function plainStatus(raw: string): string {
  const s = raw.trim().toUpperCase();
  const map: Record<string, string> = {
    'GROUP LIVE': 'Now run as one group',
    'GROUP LIVE — NEW': 'Newly run as one group',
    'GROUP — PHASED': 'Merging in stages',
    'MERGER IN PROCESS': 'Merger underway',
    'COMPLETE': 'Merger complete',
    'TRANSFER COMPLETE': 'Services moved across',
    'NEW ENTITY': 'Brand-new organisation',
    'DE-ESCALATED': 'Merger paused',
    'GROUP — DE-ESCALATED': 'Group plan paused',
    'WATCH': 'Just watching for now',
  };
  return map[s] ?? raw;
}

/** Colour used for trusts that are not in any merger group, in merger mode. */
export const MERGER_NEUTRAL_COLOR = '#e7eaee';

/** All stages, most-actionable first. */
export const MERGER_URGENCIES: MergerUrgency[] = ['active', 'complete', 'onhold'];

/** Legend entries, most-urgent first. */
export const MERGER_LEGEND: {
  urgency: MergerUrgency;
  label: string;
  color: string;
  meaning: string;
}[] = MERGER_URGENCIES.map((u) => ({
  urgency: u,
  label: urgencyLabel(u),
  color: urgencyColor(u),
  meaning: urgencyMeaning(u),
}));

/**
 * Normalise a trust name for matching between datasets: lowercased, punctuation
 * stripped, whitespace collapsed, and common NHS suffixes dropped, so a name
 * lines up whether or not it ends in "NHS Foundation Trust" / "NHS Trust".
 */
export function normalizeTrustName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(nhs foundation trust|nhs trust|foundation trust|trust)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
