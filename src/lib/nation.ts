/** UK nations supported by the territory map. */
export type Nation = 'England' | 'Wales' | 'Scotland';

export const NATION_ORDER: Nation[] = ['England', 'Wales', 'Scotland'];

export const NHS_LABEL: Record<Nation, string> = {
  England: 'NHS England',
  Wales: 'NHS Wales',
  Scotland: 'NHS Scotland',
};

export const ALL_NHS_LABEL = 'All NHS';

export function isNation(value: string): value is Nation {
  return value === 'England' || value === 'Wales' || value === 'Scotland';
}

export function parseNation(raw: string, fallback: Nation = 'England'): Nation {
  const t = raw.trim();
  if (isNation(t)) return t;
  const fromLabel = Object.entries(NHS_LABEL).find(([, label]) => label === t);
  if (fromLabel) return fromLabel[0] as Nation;
  return fallback;
}

export function nhsLabel(nation: Nation): string {
  return NHS_LABEL[nation];
}
