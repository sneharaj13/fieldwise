import { describe, expect, it } from 'vitest';
import { mergerStageKey, suggest, type MergerStageKey } from '../src/lib/suggest';
import type { MeStatus } from '../src/types/territory';
import { makeTrust } from './helpers';

const rule = (meStatus: MeStatus, stage: MergerStageKey, expiredProducts: string[] = []) =>
  suggest(makeTrust({ meStatus, expiredProducts }), stage).priority;

describe('the ten rules, first match wins', () => {
  it('rule 1: lapsed, or any expired product, beats everything', () => {
    expect(rule('Lapsed', 'none')).toBe(1);
    expect(rule('AD + ME', 'none', ['Patch Scheduler'])).toBe(1);
    expect(rule('Whitespace', 'merging', ['Old Product'])).toBe(1);
    expect(rule('AD only', 'merging', ['Directory Audit'])).toBe(1);
    expect(rule('Lapsed', 'paused')).toBe(1);
  });
  it('rule 2: merging and not a customer', () => expect(rule('Whitespace', 'merging')).toBe(2));
  it('rule 3: merging and a customer (any status except Whitespace)', () => {
    for (const s of ['AD + ME', 'AD only', 'ME only', 'Non-trust customer'] as MeStatus[]) expect(rule(s, 'merging')).toBe(3);
  });
  it('rule 4: merged and a customer', () => expect(rule('ME only', 'merged')).toBe(4));
  it('rule 5: merged and not a customer', () => expect(rule('Whitespace', 'merged')).toBe(5));
  it('rule 6: merger paused, whoever it is', () => {
    expect(rule('Whitespace', 'paused')).toBe(6);
    expect(rule('AD + ME', 'paused')).toBe(6);
  });
  it('rules 7 to 9: product families, no merger', () => {
    expect(rule('ME only', 'none')).toBe(7);
    expect(rule('AD only', 'none')).toBe(8);
    expect(rule('AD + ME', 'none')).toBe(9);
  });
  it('rule 10: everything else', () => {
    expect(rule('Whitespace', 'none')).toBe(10);
    // Non-trust customers have no product family, so they fall through to rule 10.
    expect(rule('Non-trust customer', 'none')).toBe(10);
  });

  it('returns the facts that fired the rule, naming the expired product', () => {
    const s = suggest(makeTrust({ meStatus: 'AD + ME', expiredProducts: ['Patch Scheduler', 'Network Watch'] }), 'merging');
    expect(s.action).toBe('Win back');
    expect(s.facts).toBe('Identity and IT operations customer; expired: Patch Scheduler, Network Watch');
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
