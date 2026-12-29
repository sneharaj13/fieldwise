import { bundledBoundaries, bundledData } from './bundledFiles';
import { buildTerritory } from './loadTerritory';

export async function createTerritoryModel() {
  const bundle = buildTerritory(bundledData, bundledBoundaries);
  return { bundle };
}

export type TerritoryModel = Awaited<ReturnType<typeof createTerritoryModel>>;
