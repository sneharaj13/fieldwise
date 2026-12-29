import { computeRollup, penetrationPct } from '../lib/coverage';
import type { IcbRollup, TrustRecord } from '../types/territory';

export function buildIcbRollups(trusts: TrustRecord[]): Map<string, IcbRollup> {
  const byCode = new Map<string, TrustRecord[]>();
  for (const t of trusts) {
    if (!t.icbCode) continue;
    const list = byCode.get(t.icbCode) ?? [];
    list.push(t);
    byCode.set(t.icbCode, list);
  }

  const out = new Map<string, IcbRollup>();
  for (const [icbCode, group] of byCode) {
    const rollup = computeRollup(group);
    const sample = group[0]!;
    out.set(icbCode, {
      ...rollup,
      icbCode,
      icbName: sample.icbName,
      region: sample.region,
      penetrationPct: penetrationPct(rollup.allCustomers, rollup.totalTrusts),
    });
  }
  return out;
}
