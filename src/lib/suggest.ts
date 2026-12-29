import type { MergerUrgency, TrustRecord } from '../types/territory';
import { COVERAGE_STATUS_LABEL } from './coverage';

/** Merger lifecycle as the rule engine sees it. */
export type MergerStageKey = 'merging' | 'merged' | 'paused' | 'none';

/** Map the app's merger stage (or absence of one) to the rule-engine stage. */
export function mergerStageKey(urgency: MergerUrgency | null | undefined): MergerStageKey {
  switch (urgency) {
    case 'active':
      return 'merging';
    case 'complete':
      return 'merged';
    case 'onhold':
      return 'paused';
    default:
      return 'none';
  }
}

export interface Suggestion {
  /** The rule that fired, 1 (highest) … 10 (lowest). Also the sort order. */
  priority: number;
  action: string;
  /** The facts about this trust that made the rule fire. */
  facts: string;
  /** Why the rule exists. */
  why: string;
}

const STAGE_FACT: Record<MergerStageKey, string> = {
  merging: 'merging now',
  merged: 'already merged',
  paused: 'merger paused',
  none: 'no merger signal',
};

/**
 * Next-best-action for a trust. Ordered rules, first match wins — the priority
 * number is the rule number, so it doubles as the sort key. Rules 2 and 3 are
 * the active working queue.
 *
 * Inputs: coverage segment (coverageStatus, verbatim) + merger stage + expired licences.
 * "Customer" here means any status except Whitespace.
 */
export function suggest(trust: TrustRecord, stage: MergerStageKey): Suggestion {
  const cov = trust.coverageStatus;
  const cust = cov !== 'Whitespace';
  const expired = cov === 'Lapsed' || trust.expiredProducts.length > 0;
  const status = COVERAGE_STATUS_LABEL[cov];
  const withStage = `${status}; ${STAGE_FACT[stage]}`;
  const r = (priority: number, action: string, facts: string, why: string): Suggestion => ({
    priority,
    action,
    facts,
    why,
  });

  if (expired) {
    const products = trust.expiredProducts.join(', ');
    const facts = products ? `${status}; expired: ${products}` : status;
    return r(
      1,
      'Win back',
      facts,
      'An expired licence has a date and a known contact, so it comes before everything else.',
    );
  }
  if (stage === 'merging' && !cust)
    return r(
      2,
      'Offer planning help',
      withStage,
      'Merging trusts must choose one staff sign-in system, and that choice is still open.',
    );
  if (stage === 'merging')
    return r(
      3,
      'Support the join-up',
      withStage,
      'The combined trust may keep or replace what is in use. Ask what it needs first.',
    );
  if (stage === 'merged' && cust)
    return r(
      4,
      'Ask to share learning',
      withStage,
      'It has been through a merger and can tell others what worked.',
    );
  if (stage === 'merged')
    return r(
      5,
      'Offer a post-merger review',
      withStage,
      'Separate staff directories often remain after the legal merger.',
    );
  if (stage === 'paused')
    return r(6, 'Wait', withStage, "No decision is due, so a visit wastes the trust's time.");
  if (cov === 'IT ops only')
    return r(
      7,
      'Introduce identity products',
      withStage,
      'They know the company but have no identity product.',
    );
  if (cov === 'Identity only')
    return r(
      8,
      'Introduce IT operations products',
      withStage,
      'The same gap, the other way round.',
    );
  if (cov === 'Both')
    return r(
      9,
      'Protect and deepen',
      withStage,
      'Nothing obvious to add, so look after renewals.',
    );
  return r(10, 'First contact', withStage, 'Nothing else to go on, so it comes last.');
}

/** Colour band for the action, by priority tier (hot → cool). */
export function suggestionTone(priority: number): 'act' | 'grow' | 'hold' {
  if (priority <= 3) return 'act'; // win back / planning help / join-up — the working queue
  if (priority <= 5) return 'grow'; // share learning / post-merger review
  return 'hold'; // wait / introduce / protect / first contact
}
