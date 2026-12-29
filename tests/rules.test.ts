import { describe, expect, it } from 'vitest';
import { mergerStageKey, suggest, type MergerStageKey } from '../src/lib/suggest';
import type { CoverageStatus } from '../src/types/territory';
import { makeTrust } from './helpers';

const rule = (coverageStatus: CoverageStatus, stage: MergerStageKey, expiredProducts: string[] = []) =>
  suggest(makeTrust({ coverageStatus, expiredProducts }), stage).priority;

describe('the ten rules, first match wins', () => {
  it('rule 1: lapsed, or any expired product, beats everything', () => {
    expect(rule('Lapsed', 'none')).toBe(1);
    expect(rule('Both', 'none', ['Stitchwork Updates'])).toBe(1);
    expect(rule('Whitespace', 'merging', ['Old Product'])).toBe(1);
    expect(rule('Identity only', 'merging', ['Latchkey Sign-in'])).toBe(1);
    expect(rule('Lapsed', 'paused')).toBe(1);
  });
  it('rule 2: merging and not a customer', () => expect(rule('Whitespace', 'merging')).toBe(2));
  it('rule 3: merging and a customer (any status except Whitespace)', () => {
    for (const s of ['Both', 'Identity only', 'IT ops only', 'Non-trust customer'] as CoverageStatus[]) expect(rule(s, 'merging')).toBe(3);
  });
  it('rule 4: merged and a customer', () => expect(rule('IT ops only', 'merged')).toBe(4));
  it('rule 5: merged and not a customer', () => expect(rule('Whitespace', 'merged')).toBe(5));
  it('rule 6: merger paused, whoever it is', () => {
    expect(rule('Whitespace', 'paused')).toBe(6);
    expect(rule('Both', 'paused')).toBe(6);
  });
  it('rules 7 to 9: product families, no merger', () => {
    expect(rule('IT ops only', 'none')).toBe(7);
    expect(rule('Identity only', 'none')).toBe(8);
    expect(rule('Both', 'none')).toBe(9);
  });
  it('rule 10: everything else', () => {
    expect(rule('Whitespace', 'none')).toBe(10);
    // Non-trust customers have no product family, so they fall through to rule 10.
    expect(rule('Non-trust customer', 'none')).toBe(10);
  });

  it('returns the facts that fired the rule, naming the expired product', () => {
    const s = suggest(makeTrust({ coverageStatus: 'Both', expiredProducts: ['Stitchwork Updates', 'Lamplight Monitoring'] }), 'merging');
    expect(s.action).toBe('Win back');
    expect(s.facts).toBe('Identity and IT operations customer; expired: Stitchwork Updates, Lamplight Monitoring');
    expect(s.why).toMatch(/expired licence/);
    expect(suggest(makeTrust(), 'merged').facts).toBe('Not a customer; already merged');
  });

  it('maps merger stages onto rule stages', () => {
    expect(mergerStageKey('active')).toBe('merging');
    expect(mergerStageKey('complete')).toBe('merged');
    expect(mergerStageKey('onhold')).toBe('paused');
    expect(mergerStageKey(null)).toBe('none');
  });
});
