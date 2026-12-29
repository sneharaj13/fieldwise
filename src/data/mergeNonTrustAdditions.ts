import { shortenIcbName } from '../lib/displayNames';
import { icbNameKey } from '../lib/icbNameKey';
import type { TrustRecord } from '../types/territory';

function buildIcbNameToCode(trusts: TrustRecord[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const t of trusts) {
    if (!t.icbCode || !t.icbName) continue;
    if (/^E54/i.test(t.icbCode)) continue;
    map.set(icbNameKey(t.icbName), t.icbCode);
  }
  return map;
}

function resolveIcbCode(record: TrustRecord, lookup: Map<string, string>): string {
  if (!/^E54/i.test(record.icbCode)) return record.icbCode;
  return lookup.get(icbNameKey(record.icbName)) ?? record.icbCode;
}

/** Ensure mapping notes explain legacy → current remapping. */
function enrichMappingNote(row: TrustRecord): string {
  const legacy = row.trustName.trim();
  const successor = shortenIcbName(row.icbName);
  const csvNote = row.mappingNote.trim();

  if (csvNote.toLowerCase().startsWith('outdated entity:')) {
    return csvNote;
  }
  if (csvNote.toLowerCase().startsWith('legacy /')) {
    return csvNote;
  }
  if (csvNote.toLowerCase().startsWith('not a separate icb')) {
    return csvNote;
  }

  switch (row.orgType) {
    case 'Former CCG':
      return [
        `Outdated entity: former CCG (“${legacy}”).`,
        `Mapped to successor ICB: ${successor} (Apr 2026).`,
        csvNote,
      ]
        .filter(Boolean)
        .join(' ');
    case 'Former ICB':
      return [
        `Outdated entity: former ICB (“${legacy}”).`,
        `Mapped to current ICB geography: ${successor}.`,
        csvNote,
      ]
        .filter(Boolean)
        .join(' ');
    case 'Sub-ICB reference':
      return [
        `Outdated reference: not a separate ICB (“${legacy}”).`,
        `Mapped to parent ICB: ${successor}.`,
        csvNote,
      ]
        .filter(Boolean)
        .join(' ');
    case 'ICB':
      if (
        csvNote.toLowerCase().includes('shortened') ||
        csvNote.toLowerCase().includes('legacy')
      ) {
        return csvNote;
      }
      return csvNote || `Current statutory ICB (${successor}).`;
  }

  return csvNote;
}

function normalizeNonTrustRow(
  row: TrustRecord,
  icbLookup: Map<string, string>,
): TrustRecord {
  const icbCode = resolveIcbCode(row, icbLookup);

  return {
    ...row,
    nation: 'England',
    icbCode,
    mappingNote: enrichMappingNote(row),
    isCustomer: true,
    coverageStatus: row.coverageStatus === 'Whitespace' ? 'Non-trust customer' : row.coverageStatus,
  };
}

/** Prepare non-trust org rows; skip ODS codes already in the trust list. */
export function prepareNonTrustOrgs(
  trusts: TrustRecord[],
  additions: TrustRecord[],
): TrustRecord[] {
  if (additions.length === 0) return [];

  const existing = new Set(trusts.map((t) => t.odsCode));
  const icbLookup = buildIcbNameToCode(trusts);
  const out: TrustRecord[] = [];

  for (const row of additions) {
    if (existing.has(row.odsCode)) continue;
    out.push(normalizeNonTrustRow(row, icbLookup));
    existing.add(row.odsCode);
  }

  return out;
}
