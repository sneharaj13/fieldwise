/**
 * Abbreviation → full product name, by product family. Tokens in the CSV
 * product columns are looked up here (case-insensitive); anything not listed
 * is shown exactly as written. Replace these with your own products.
 *
 * Family 1: identity products.
 */
export const IDENTITY_ABBREVIATIONS: Record<string, string> = {
  latch: 'Latchkey Sign-in',
  roll: 'Rollcall Access Reviews',
  porch: 'Porchlight Admin',
};

/** Family 2: IT operations products. */
export const IT_OPS_ABBREVIATIONS: Record<string, string> = {
  shed: 'Toolshed Devices',
  lamp: 'Lamplight Monitoring',
  switch: 'Switchroom Helpdesk',
  stitch: 'Stitchwork Updates',
};

function sortedKeys(map: Record<string, string>): string[] {
  return Object.keys(map).sort((a, b) => b.length - a.length);
}

const IDENTITY_KEYS = sortedKeys(IDENTITY_ABBREVIATIONS);
const IT_OPS_KEYS = sortedKeys(IT_OPS_ABBREVIATIONS);

function expandToken(token: string, map: Record<string, string>, keys: string[]): string {
  const t = token.trim().toLowerCase();
  if (!t || t === '-') return '';
  if (map[t]) return map[t];
  for (const k of keys) {
    if (t === k) return map[k]!;
  }
  return token.trim();
}

function parseProductField(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of trimmed.split(',')) {
    const token = part.trim();
    if (!token || token === '-') continue;
    const lower = token.toLowerCase();
    const fromIdentity = expandToken(token, IDENTITY_ABBREVIATIONS, IDENTITY_KEYS);
    const fromItOps = expandToken(token, IT_OPS_ABBREVIATIONS, IT_OPS_KEYS);
    const expanded =
      (IDENTITY_ABBREVIATIONS[lower] ??
        IT_OPS_ABBREVIATIONS[lower] ??
        fromIdentity) ||
      fromItOps;
    if (expanded && !seen.has(expanded.toLowerCase())) {
      seen.add(expanded.toLowerCase());
      out.push(expanded);
    }
  }
  return out;
}

export function expandIdentityProducts(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of trimmed.split(',')) {
    const token = part.trim();
    if (!token || token === '-') continue;
    const lower = token.toLowerCase();
    const expanded =
      IDENTITY_ABBREVIATIONS[lower] ?? expandToken(token, IDENTITY_ABBREVIATIONS, IDENTITY_KEYS);
    if (expanded && !seen.has(expanded.toLowerCase())) {
      seen.add(expanded.toLowerCase());
      out.push(expanded);
    }
  }
  return out;
}

export function expandItOpsProducts(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of trimmed.split(',')) {
    const token = part.trim();
    if (!token || token === '-') continue;
    const lower = token.toLowerCase();
    const expanded =
      IT_OPS_ABBREVIATIONS[lower] ?? expandToken(token, IT_OPS_ABBREVIATIONS, IT_OPS_KEYS);
    if (expanded && !seen.has(expanded.toLowerCase())) {
      seen.add(expanded.toLowerCase());
      out.push(expanded);
    }
  }
  return out;
}

/** Expand a mixed abbrev field (e.g. latest expiring products list). */
export function expandProductAbbreviations(raw: string): string[] {
  return parseProductField(raw);
}

export function formatProductCount(count: number): string {
  return count === 0 ? '0' : String(count);
}
