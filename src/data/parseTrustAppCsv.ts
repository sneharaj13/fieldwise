import {
  expandIdentityProducts,
  expandItOpsProducts,
  expandProductAbbreviations,
} from '../lib/productAbbreviations';
import { parseIsCustomer, resolveCoverageStatus } from '../lib/coverageStatus';
import { parseNation, type Nation } from '../lib/nation';
import { normHeaderCell, parseCsvToRows } from './csvParse';
import type { TrustRecord } from '../types/territory';

function parsePartnerIcbs(raw: string): string[] {
  const t = raw.trim();
  if (!t) return [];
  return t
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);
}

function syntheticOdsCode(trustName: string, nation: Nation): string {
  const slug = trustName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  const prefix =
    nation === 'Wales' ? 'WLS' : nation === 'Scotland' ? 'SCO' : 'ENG';
  return `${prefix}-${slug || 'org'}`;
}

/** Trim the account manager value; blank stays blank. */
function sanitizeKam(raw: string): string {
  return raw.trim();
}

export function parseTrustAppCsv(
  content: string,
  defaultNation: Nation = 'England',
): TrustRecord[] {
  const rows = parseCsvToRows(content.trim());
  if (rows.length < 2) return [];

  const header = rows[0]!.map(normHeaderCell);
  const col = (name: string) => header.indexOf(name);

  const iOds = col('ods_code');
  const iName = col('official_name');
  const iType = col('trust_type');
  const iNation = col('nation');
  const iRegion = col('nhs_region');
  const iCounty = col('ceremonial_county');
  const iIcbCode = col('icb_code');
  const iIcbName = col('icb_name');
  const iPartners = col('partner_icbs');
  const iPartnerCount = col('partner_icb_count');
  const iPostcode = col('hq_postcode');
  const iLat = col('lat');
  const iLng = col('lng');
  const iPrecision = col('coord_precision');
  const iCustomer = col('is_customer');
  const iStatus = col('coverage_status');
  const iIdentityCount = col('identity_product_count');
  const iItOpsCount = col('it_ops_product_count');
  const iTotal = col('total_products');
  const iIdentity = col('identity_products');
  const iItOps = col('it_ops_products');
  const iEarliest = col('earliest_expiry');
  const iLatest = col('latest_expiry');
  const iResellers = col('resellers');
  const iPurchase = col('purchase_type');
  const iOrgType = col('org_type');
  const iMappingNote = col('mapping_note');
  const iExpiredProducts = col('expired_products');
  const iExpiredProductDates = col('expired_product_dates');
  const iChangeLog = col('change_log');
  const iChannelType = col('channel_type');
  const iDistributor = col('distributor');
  const iReseller = col('reseller');
  const iKam = col('kam');

  if (iName < 0 || iLat < 0 || iLng < 0) {
    throw new Error('Trust CSV is missing required columns (official_name, lat, lng)');
  }

  const out: TrustRecord[] = [];
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r]!;
    const trustName = (cells[iName] ?? '').trim();
    if (!trustName) continue;

    const nation =
      iNation >= 0
        ? parseNation(cells[iNation] ?? '', defaultNation)
        : defaultNation;

    let odsCode = iOds >= 0 ? (cells[iOds] ?? '').trim() : '';
    if (!odsCode) odsCode = syntheticOdsCode(trustName, nation);

    const lat = Number.parseFloat(cells[iLat] ?? '');
    const lng = Number.parseFloat(cells[iLng] ?? '');
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const identityRaw = iIdentity >= 0 ? (cells[iIdentity] ?? '') : '';
    const itOpsRaw = iItOps >= 0 ? (cells[iItOps] ?? '') : '';
    const identityProducts = expandIdentityProducts(identityRaw);
    const itOpsProducts = expandItOpsProducts(itOpsRaw);
    const orgType = iOrgType >= 0 ? (cells[iOrgType] ?? '').trim() : '';
    const mappingNote = iMappingNote >= 0 ? (cells[iMappingNote] ?? '').trim() : '';
    const isCustomerFlag =
      iCustomer >= 0 ? parseIsCustomer(cells[iCustomer] ?? '') : false;
    const trustTypeRaw = iType >= 0 ? (cells[iType] ?? '').trim() : '';
    const identityProductCount =
      iIdentityCount >= 0 ? Number.parseInt(cells[iIdentityCount] ?? '0', 10) || 0 : 0;
    const itOpsProductCount =
      iItOpsCount >= 0 ? Number.parseInt(cells[iItOpsCount] ?? '0', 10) || 0 : 0;

    const icbCode = iIcbCode >= 0 ? (cells[iIcbCode] ?? '').trim() : '';
    const icbName = iIcbName >= 0 ? (cells[iIcbName] ?? '').trim() : '';

    if (nation === 'England' && !icbCode) continue;

    const expiredRaw = iExpiredProducts >= 0 ? (cells[iExpiredProducts] ?? '') : '';
    const expiredProducts = expandProductAbbreviations(expiredRaw);

    out.push({
      id: odsCode,
      odsCode,
      trustName,
      trustType: trustTypeRaw || orgType,
      nation,
      region: iRegion >= 0 ? (cells[iRegion] ?? '').trim() : '',
      county: iCounty >= 0 ? (cells[iCounty] ?? '').trim() : '',
      icbCode,
      icbName,
      partnerIcbs: iPartners >= 0 ? parsePartnerIcbs(cells[iPartners] ?? '') : [],
      partnerIcbCount:
        iPartnerCount >= 0
          ? Number.parseInt(cells[iPartnerCount] ?? '0', 10) || 0
          : 0,
      postcode: iPostcode >= 0 ? (cells[iPostcode] ?? '').trim() : '',
      coordPrecision: iPrecision >= 0 ? (cells[iPrecision] ?? '').trim() : '',
      isCustomer: isCustomerFlag,
      coverageStatus: resolveCoverageStatus(
        iStatus >= 0 ? (cells[iStatus] ?? '') : '',
        isCustomerFlag,
        identityProductCount,
        itOpsProductCount,
        identityProducts,
        itOpsProducts,
      ),
      identityProductCount,
      itOpsProductCount,
      totalProducts:
        iTotal >= 0 ? Number.parseInt(cells[iTotal] ?? '0', 10) || 0 : 0,
      identityProducts,
      itOpsProducts,
      earliestExpiry: iEarliest >= 0 ? (cells[iEarliest] ?? '').trim() : '',
      latestExpiry: iLatest >= 0 ? (cells[iLatest] ?? '').trim() : '',
      resellers: iResellers >= 0 ? (cells[iResellers] ?? '').trim() : '',
      purchaseType: iPurchase >= 0 ? (cells[iPurchase] ?? '').trim() : '',
      expiredProducts,
      expiredProductDates:
        iExpiredProductDates >= 0
          ? (cells[iExpiredProductDates] ?? '').trim()
          : '',
      changeLog: iChangeLog >= 0 ? (cells[iChangeLog] ?? '').trim() : '',
      channelType: iChannelType >= 0 ? (cells[iChannelType] ?? '').trim() : '',
      distributor: iDistributor >= 0 ? (cells[iDistributor] ?? '').trim() : '',
      reseller: iReseller >= 0 ? (cells[iReseller] ?? '').trim() : '',
      kam: iKam >= 0 ? sanitizeKam(cells[iKam] ?? '') : '',
      orgType,
      mappingNote,
      lat,
      lng,
    });
  }
  return out;
}
