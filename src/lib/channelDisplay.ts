import { isCustomer } from './coverage';
import type { TrustRecord } from '../types/territory';

export interface CommercialRow {
  label: string;
  value: string;
}

/**
 * Commercial detail as discrete labelled rows (Channel / Distributor /
 * Reseller / KAM) rather than one crammed line. Customers only. Only rows
 * with a value are returned.
 */
export function commercialRows(t: TrustRecord): CommercialRow[] {
  if (!isCustomer(t.coverageStatus)) return [];

  const rows: CommercialRow[] = [];
  const channel = t.channelType.trim();
  const distributor = t.distributor.trim();
  const reseller = t.reseller.trim();
  const kam = t.kam.trim();

  if (channel) rows.push({ label: 'Channel', value: channel });
  if (distributor) rows.push({ label: 'Distributor', value: distributor });
  if (reseller) rows.push({ label: 'Reseller', value: reseller });
  if (kam) rows.push({ label: 'KAM', value: kam });

  return rows;
}
