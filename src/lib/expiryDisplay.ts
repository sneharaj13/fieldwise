const TBC = 'Licence details TBC';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** Single expiry field — blank becomes TBC. Used by CSV export (raw value). */
export function formatExpiryField(value: string): string {
  return value.trim() || TBC;
}

/** ISO `yyyy-mm-dd` → `3 Aug 2026`. Non-ISO is shown as-is (never fabricated). */
export function formatNiceDate(value: string): string {
  const v = value.trim();
  if (!v) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return v;
  return `${Number(m[3])} ${month} ${m[1]}`;
}

/**
 * Renewal line for trust detail.
 *
 * The data only holds the earliest and latest expiry across a trust's
 * products — not a date per product — so we lead with the actionable next
 * (earliest) renewal and, when they differ, show the last date and how many
 * products the span covers. We never imply a single contract term or map a
 * date to a specific product.
 */
export function formatRenewal(
  earliest: string,
  latest: string,
  productCount: number,
): string {
  const start = earliest.trim();
  const end = latest.trim();
  if (!start && !end) return TBC;

  const startNice = formatNiceDate(start) || TBC;
  if (!end || start === end) return startNice;

  const endNice = formatNiceDate(end) || TBC;
  const span = productCount >= 2 ? ` · ${productCount} products` : '';
  return `${startNice} · last ${endNice}${span}`;
}

/**
 * Near-term renewal cue from the earliest expiry. Returns a short label when
 * the next renewal is within ~6 months of `now` (and not already past), else
 * null. `now` is passed in so this stays pure/testable.
 */
export function renewalUrgency(
  earliest: string,
  now: Date,
): { label: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(earliest.trim());
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const days = (target.getTime() - now.getTime()) / 86_400_000;
  if (days < 0 || days > 183) return null;
  const months = Math.round(days / 30);
  return { label: months <= 1 ? 'Renews within a month' : `Renews in ~${months} mo` };
}
