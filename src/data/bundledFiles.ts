// The data and boundary files, bundled into the page at build time (not
// fetched), so the built HTML works when opened straight from disk with no
// server and no network. Which folders: see DATA_DIR / BOUNDARIES_DIR in
// vite.config.ts.
import type { RawFiles } from './loadTerritory';

const dataGlob = import.meta.glob('@data/*.{csv,json}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const boundaryGlob = import.meta.glob('@boundaries/*.geojson', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function byFileName(glob: Record<string, string>): RawFiles {
  return Object.fromEntries(
    Object.entries(glob).map(([p, text]) => [p.slice(p.lastIndexOf('/') + 1), text]),
  );
}

export const bundledData: RawFiles = byFileName(dataGlob);
export const bundledBoundaries: RawFiles = byFileName(boundaryGlob);
