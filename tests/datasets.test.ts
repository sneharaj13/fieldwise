import { describe, expect, it, vi } from 'vitest';
import { buildMergerGroups, buildMergerIndex } from '../src/data/mergerData';
import { mergerStageKey, suggest } from '../src/lib/suggest';
import type { TerritoryBundle } from '../src/types/territory';
import { loadFolder } from './helpers';

vi.spyOn(console, 'warn').mockImplementation(() => {});

function rulesFor(bundle: TerritoryBundle) {
  const index = buildMergerIndex(bundle.trusts, bundle.mergerFile);
  const all = [...bundle.trusts, ...bundle.nonTrustOrgs];
  return {
    index,
    byName: new Map(all.map((t) => [t.trustName, suggest(t, mergerStageKey(index.byId.get(t.id)?.urgency ?? null)).priority])),
  };
}

describe('sample data (data/sample)', () => {
  const bundle = loadFolder('data/sample');
  const { index, byName } = rulesFor(bundle);

  it('loads every organisation except the three deliberately broken rows', () => {
    expect(bundle.trusts.filter((t) => t.nation === 'England')).toHaveLength(172);
    expect(bundle.trusts.filter((t) => t.nation === 'Wales')).toHaveLength(11);
    expect(bundle.trusts.filter((t) => t.nation === 'Scotland')).toHaveLength(15);
    expect(bundle.nonTrustOrgs).toHaveLength(9); // one row repeats a trust's code and is skipped
  });
  it('joins every ICB polygon and every merger row but the one deliberately unmatched', () => {
    expect(bundle.icbGeoJson.features.every((f) => f.properties.icb_code)).toBe(true);
    expect(index.unmatched).toHaveLength(1);
    expect(buildMergerGroups(bundle.trusts, index)).toHaveLength(16);
  });
  it('resolves ONS-style (E54) ICB codes on non-trust rows by name', () => {
    expect(bundle.nonTrustOrgs.every((o) => /^ICB\d\d$/.test(o.icbCode))).toBe(true);
  });
  it('fires every one of the ten rules at least once', () => {
    const fired = new Set(byName.values());
    for (let r = 1; r <= 10; r++) expect(fired.has(r), `rule ${r}`).toBe(true);
  });
  it('reads the snapshot date and notice from settings.json', () => {
    expect(bundle.settings.snapshotLabel).toBe('30 June 2026');
    expect(bundle.settings.notice).toMatch(/invented/);
  });
});

describe('your own data: examples/minimal gives its own, hand-checked results', () => {
  const bundle = loadFolder('examples/minimal');
  const { byName } = rulesFor(bundle);

  it('loads only the example trusts, with no Wales, Scotland or non-trust files', () => {
    expect(bundle.trusts).toHaveLength(11);
    expect(bundle.nonTrustOrgs).toHaveLength(0);
  });
  it('gives each trust the rule worked out by hand', () => {
    expect(Object.fromEntries(byName)).toEqual({
      'Example North Hospitals NHS Foundation Trust': 1, // expired product beats merging
      'Example Former Customer NHS Trust': 1, // lapsed
      'Example North Community NHS Trust': 2,
      'Example North Mental Health NHS Foundation Trust': 3, // merger row says "Foundation Trust" without "NHS"
      'Example Midlands Hospitals NHS Trust': 4, // merger row is in capitals
      'Example Midlands Community NHS Trust': 5,
      'Example Midlands Partnership NHS Foundation Trust': 6,
      'Example Shropshire Ambulance Service NHS Trust': 7,
      'Example Shropshire Hospitals NHS Trust': 8,
      'Example Cheshire Hospitals NHS Foundation Trust': 9,
      'Example Welsh Border Community NHS Trust': 10,
    });
  });
  it('uses its own snapshot date and shows no notice', () => {
    expect(bundle.settings.snapshotLabel).toBe('1 December 2026');
    expect(bundle.settings.notice).toBe('');
  });
});
