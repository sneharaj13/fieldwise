/**
 * Abbreviation → full product name, by product family. Tokens in the CSV
 * product columns are looked up here (case-insensitive); anything not listed
 * is shown exactly as written. Replace these with your own products.
 *
 * Family 1 ("AD" in the data, shown as "Identity"): identity products.
 */
export const AD_GROUP_ABBREVIATIONS: Record<string, string> = {
  dira: 'Directory Audit',
  dirm: 'Directory Admin',
  sssi: 'Self-Service Sign-in',
  dirb: 'Directory Backup',
  faa: 'File Access Audit',
  slm: 'Security Log Monitor',
  'slm msp': 'Security Log Monitor MSP edition',
  idb: 'Identity Bundle',
};

/** Family 2 ("ME" in the data, shown as "IT operations"): IT operations products. */
export const ME_GROUP_ABBREVIATIONS: Record<string, string> = {
  dfm: 'Device Fleet Manager',
  'dfm cloud': 'Device Fleet Manager Cloud',
  psch: 'Patch Scheduler',
  nww: 'Network Watch',
  sds: 'Service Desk Studio',
  ahm: 'App Health Monitor',
  mfm: 'Mobile Fleet Manager',
  pav: 'Privileged Access Vault',
  areg: 'Asset Register',
};

function sortedKeys(map: Record<string, string>): string[] {
  return Object.keys(map).sort((a, b) => b.length - a.length);
}

const AD_KEYS = sortedKeys(AD_GROUP_ABBREVIATIONS);
const ME_KEYS = sortedKeys(ME_GROUP_ABBREVIATIONS);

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
    const fromAd = expandToken(token, AD_GROUP_ABBREVIATIONS, AD_KEYS);
    const fromMe = expandToken(token, ME_GROUP_ABBREVIATIONS, ME_KEYS);
    const expanded =
      (AD_GROUP_ABBREVIATIONS[lower] ??
        ME_GROUP_ABBREVIATIONS[lower] ??
        fromAd) ||
      fromMe;
    if (expanded && !seen.has(expanded.toLowerCase())) {
      seen.add(expanded.toLowerCase());
      out.push(expanded);
    }
  }
  return out;
}

export function expandAdGroupProducts(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of trimmed.split(',')) {
    const token = part.trim();
    if (!token || token === '-') continue;
    const lower = token.toLowerCase();
    const expanded =
      AD_GROUP_ABBREVIATIONS[lower] ?? expandToken(token, AD_GROUP_ABBREVIATIONS, AD_KEYS);
    if (expanded && !seen.has(expanded.toLowerCase())) {
      seen.add(expanded.toLowerCase());
      out.push(expanded);
    }
  }
  return out;
}

export function expandMeGroupProducts(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of trimmed.split(',')) {
    const token = part.trim();
    if (!token || token === '-') continue;
    const lower = token.toLowerCase();
    const expanded =
      ME_GROUP_ABBREVIATIONS[lower] ?? expandToken(token, ME_GROUP_ABBREVIATIONS, ME_KEYS);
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
