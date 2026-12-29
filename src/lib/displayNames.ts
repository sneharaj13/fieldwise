import { COVERAGE_STATUS_LABEL, COVERAGE_STATUS_SHORT } from './coverage';
import type { Nation } from './nation';
import type { CoverageStatus } from '../types/territory';

/** Short label for ICB names in lists and panel headers. */
export function shortenIcbName(name: string): string {
  return name
    .replace(/^NHS\s+/i, '')
    .replace(/\s+INTEGRATED CARE BOARD$/i, '')
    .trim();
}

export function shortenCoverageLabel(status: CoverageStatus | string): string {
  if (status in COVERAGE_STATUS_SHORT) {
    return COVERAGE_STATUS_SHORT[status as CoverageStatus];
  }
  return status;
}

export function formatCoverageLabel(
  status: CoverageStatus | string,
  nation?: Nation | null,
): string {
  if (status === 'Whitespace' && nation && nation !== 'England') {
    return 'Prospect';
  }
  if (status in COVERAGE_STATUS_LABEL) {
    return COVERAGE_STATUS_LABEL[status as CoverageStatus];
  }
  return status;
}
