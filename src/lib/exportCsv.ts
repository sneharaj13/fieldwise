import { coverageStatusLabel } from './coverage';
import { nhsLabel } from './nation';
import { formatExpiryField } from './expiryDisplay';
import type { TrustRecord } from '../types/territory';
import { formatProductCount } from '../lib/productAbbreviations';

function escapeCsvCell(value: string | number | boolean | undefined | null): string {
  if (value === undefined || value === null) return '';
  const s = String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export interface ExportOptions {
  trusts: TrustRecord[];
  filename?: string;
}

export function exportTrustsCsv({
  trusts,
  filename = 'nhs-trusts-filtered.csv',
}: ExportOptions): void {
  const headers = [
    'ODS Code',
    'Trust',
    'NHS',
    'Trust Type',
    'Org Type',
    'Mapping Note',
    'Region',
    'County',
    'ICB Code',
    'ICB Name',
    'Coverage',
    'Identity Products',
    'IT Operations Products',
    '# Identity Products',
    '# IT Operations Products',
    'Expired Products',
    'Expired Product Dates',
    'Earliest Expiry',
    'Latest Expiry',
    'Channel Type',
    'Distributor',
    'Reseller',
    'KAM',
    'Purchase Type',
    'Reseller(s) (legacy)',
    'Change Log',
    'Postcode',
    'Latitude',
    'Longitude',
  ];

  const rows = trusts.map((t) => [
    t.odsCode,
    t.trustName,
    nhsLabel(t.nation),
    t.trustType,
    t.orgType,
    t.mappingNote,
    t.region,
    t.county,
    t.icbCode,
    t.icbName,
    coverageStatusLabel(t.coverageStatus),
    t.identityProducts.join('; '),
    t.itOpsProducts.join('; '),
    formatProductCount(t.identityProductCount),
    formatProductCount(t.itOpsProductCount),
    t.expiredProducts.join('; '),
    t.expiredProductDates,
    formatExpiryField(t.earliestExpiry),
    formatExpiryField(t.latestExpiry),
    t.channelType,
    t.distributor,
    t.reseller,
    t.kam,
    t.purchaseType,
    t.resellers,
    t.changeLog,
    t.postcode,
    t.lat,
    t.lng,
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
