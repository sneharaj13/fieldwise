import { describe, expect, it } from 'vitest';
import { parseTrustAppCsv } from '../src/data/parseTrustAppCsv';
import { channelOf } from '../src/lib/channel';
import { normalizeTrustName, urgencyFromStatus } from '../src/lib/merger';
import { parseSettings } from '../src/data/loadTerritory';
import { makeTrust } from './helpers';

const HEADER = 'ods_code, Official_Name ,nation,icb_code,icb_name,lat,lng,is_customer,COVERAGE_STATUS,identity_products,it_ops_products,expired_products';

describe('trust CSV parsing', () => {
  const csv = '\uFEFF' + [
    HEADER,
    'A1,Alpha NHS Trust,England,ICB01,NHS X ICB,52.1,-1.2,yes,,"LATCH, Latchkey Sign-in, roll,",-,stitch',
    'A2,"Beta, ""Gamma"" NHS Trust",England,ICB01,NHS X ICB, 52.2 ,-1.3,N,Customer,,,',
    ',Delta NHS Trust,NHS Wales,,,51.5,-3.2,Y,identity+it ops,,lamp,',
    'A4,,England,ICB01,,52,-1,N,Whitespace,,,',
    'A5,No Coordinates NHS Trust,England,ICB01,,TBC,,N,Whitespace,,,',
    'A6,No ICB NHS Trust,England,,,52,-1,N,Whitespace,,,',
    '',
  ].join('\r\n');
  const rows = parseTrustAppCsv(csv, 'England');

  it('drops rows with no name, no coordinates, or an England row with no ICB code', () => {
    expect(rows.map((r) => r.trustName)).toEqual(['Alpha NHS Trust', 'Beta, "Gamma" NHS Trust', 'Delta NHS Trust']);
  });
  it('reads a byte-order mark and headers in any case and spacing', () => {
    expect(rows[0]!.odsCode).toBe('A1');
    expect(rows[0]!.isCustomer).toBe(true);
  });
  it('expands abbreviations, de-duplicates, and ignores "-" and stray commas', () => {
    expect(rows[0]!.identityProducts).toEqual(['Latchkey Sign-in', 'Rollcall Access Reviews']);
    expect(rows[0]!.itOpsProducts).toEqual([]);
    expect(rows[0]!.expiredProducts).toEqual(['Stitchwork Updates']);
  });
  it('works out the coverage status from products when it is blank or not a known value', () => {
    expect(rows[0]!.coverageStatus).toBe('Identity only');
    expect(rows[2]!.coverageStatus).toBe('IT ops only');
    expect(rows[1]!.coverageStatus).toBe('Non-trust customer');
  });
  it('accepts "NHS Wales" as a nation and makes up a code when ods_code is blank', () => {
    expect(rows[2]!.nation).toBe('Wales');
    expect(rows[2]!.odsCode).toBe('WLS-delta-nhs-trust');
  });
});

describe('channel from purchase_type', () => {
  const ch = (purchaseType: string) => channelOf(makeTrust({ purchaseType }));
  it('buckets the ways people write it', () => {
    expect(ch('Direct')).toBe('Direct');
    expect(ch('reseller')).toBe('Reseller');
    expect(ch('Direct; Reseller')).toBe('Mixed');
    expect(ch('Direct; Direct, Reseller')).toBe('Mixed');
    expect(ch('')).toBeNull();
    expect(ch('Framework call-off')).toBeNull();
  });
});

describe('merger matching and stages', () => {
  it('matches names regardless of case, punctuation, "&" and the NHS Trust suffix', () => {
    const a = normalizeTrustName('Alpha and Beta Hospitals NHS Foundation Trust');
    expect(normalizeTrustName('ALPHA & BETA HOSPITALS NHS TRUST')).toBe(a);
    expect(normalizeTrustName('  Alpha and Beta Hospitals ')).toBe(a);
  });
  it('maps status text to a stage', () => {
    expect(urgencyFromStatus('COMPLETE', 0)).toBe('complete');
    expect(urgencyFromStatus('Transfer complete', 0)).toBe('complete');
    expect(urgencyFromStatus('NEW ENTITY', 0)).toBe('complete');
    expect(urgencyFromStatus('DE-ESCALATED', 0)).toBe('onhold');
    expect(urgencyFromStatus('On hold', 0)).toBe('onhold');
    expect(urgencyFromStatus('WATCH', 0)).toBe('onhold');
    expect(urgencyFromStatus('MERGER IN PROCESS', 0)).toBe('active');
    expect(urgencyFromStatus('anything else', 0)).toBe('active');
  });
});

describe('settings.json', () => {
  it('reads the snapshot date and notice', () => {
    const s = parseSettings('{"snapshotDate":"2026-06-30","notice":"Invented."}');
    expect(s.snapshotLabel).toBe('30 June 2026');
    expect(s.notice).toBe('Invented.');
  });
  it('uses today when there is no file', () => {
    expect(parseSettings(undefined, new Date(2027, 0, 5)).snapshotLabel).toBe('5 January 2027');
  });
  it('rejects a date in another format', () => {
    expect(() => parseSettings('{"snapshotDate":"30/06/2026"}')).toThrow(/2026-06-30/);
  });
});
