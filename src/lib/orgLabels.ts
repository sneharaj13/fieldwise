import type { Nation } from './nation';

/** England uses “trust”; Wales & Scotland use broader “organisation” wording. */
export function usesTrustTerminology(nation: Nation | null): boolean {
  return nation === 'England';
}

/** England non-trust customers (ICBs, legacy CCGs) apply to All NHS and NHS England. */
export function includesEnglandNonTrust(nation: Nation | null): boolean {
  return nation === null || nation === 'England';
}

export function orgPlural(nation: Nation | null, count: number): string {
  if (usesTrustTerminology(nation)) {
    return count === 1 ? 'trust' : 'trusts';
  }
  return count === 1 ? 'organisation' : 'organisations';
}

export function orgSingular(nation: Nation | null): string {
  return usesTrustTerminology(nation) ? 'Trust' : 'Organisation';
}

export function panelListTitle(nation: Nation | null): string {
  return usesTrustTerminology(nation) ? 'NHS trusts' : 'Organisations';
}

export function panelKicker(nation: Nation | null): string {
  return usesTrustTerminology(nation) ? 'NHS trusts' : 'Organisations';
}

export function rollupTotalLabel(nation: Nation | null): string {
  return usesTrustTerminology(nation) ? 'Trusts' : 'Organisations';
}

export function coverageAllLabel(nation: Nation | null): string {
  return usesTrustTerminology(nation) ? 'All trusts' : 'All organisations';
}

export function searchPlaceholder(nation: Nation | null): string {
  if (nation === 'England') {
    return 'Search trusts, ICBs, regions… (⌘K)';
  }
  if (nation) {
    return 'Search organisations, regions… (⌘K)';
  }
  return 'Search organisations, ICBs, regions… (⌘K)';
}
