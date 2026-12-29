import fs from 'node:fs';
import path from 'node:path';
import { BOUNDARY_FILES, DATA_FILES, buildTerritory, type RawFiles } from '../src/data/loadTerritory';
import type { TrustRecord } from '../src/types/territory';

export const root = path.resolve(__dirname, '..');

/** Read a data folder and the boundaries folder from disk and build the model, as the app does. */
export function loadFolder(dataDir: string, boundariesDir = path.join(root, 'data/boundaries')) {
  const read = (dir: string, names: string[]): RawFiles =>
    Object.fromEntries(
      names
        .filter((n) => fs.existsSync(path.join(dir, n)))
        .map((n) => [n, fs.readFileSync(path.join(dir, n), 'utf8')]),
    );
  return buildTerritory(
    read(path.join(root, dataDir), Object.values(DATA_FILES)),
    read(boundariesDir, Object.values(BOUNDARY_FILES)),
  );
}

/** A trust record with sensible blanks; override what the test is about. */
export function makeTrust(overrides: Partial<TrustRecord> = {}): TrustRecord {
  return {
    id: 'T1', odsCode: 'T1', trustName: 'Test Hospitals NHS Trust', trustType: 'Acute - Medium',
    nation: 'England', region: 'Midlands', county: 'Staffordshire', icbCode: 'ICB01', icbName: 'NHS Test ICB',
    partnerIcbs: [], partnerIcbCount: 0, postcode: '', coordPrecision: '', isCustomer: false,
    coverageStatus: 'Whitespace', identityProductCount: 0, itOpsProductCount: 0, totalProducts: 0, identityProducts: [], itOpsProducts: [],
    earliestExpiry: '', latestExpiry: '', resellers: '', purchaseType: '', expiredProducts: [], expiredProductDates: '',
    changeLog: '', channelType: '', distributor: '', reseller: '', kam: '', orgType: '', mappingNote: '', lat: 52.5, lng: -2,
    ...overrides,
  };
}
