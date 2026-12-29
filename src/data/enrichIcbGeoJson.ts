import { icbNameKey } from '../lib/icbNameKey';
import type {
  IcbFeatureCollection,
  IcbRecord,
  TrustRecord,
} from '../types/territory';

/** Attach trust `icb_code` onto ONS polygons via normalised ICB name. */
export function enrichIcbGeoJson(
  raw: IcbFeatureCollection,
  trusts: TrustRecord[],
): { geoJson: IcbFeatureCollection; icbs: IcbRecord[] } {
  const nameToCode = new Map<string, string>();
  const icbMeta = new Map<string, { icbName: string; region: string }>();

  for (const t of trusts) {
    if (!t.icbCode) continue;
    nameToCode.set(icbNameKey(t.icbName), t.icbCode);
    if (!icbMeta.has(t.icbCode)) {
      icbMeta.set(t.icbCode, { icbName: t.icbName, region: t.region });
    }
  }

  const features = raw.features.map((f) => {
    const onsName = f.properties.ICB26NM ?? '';
    const icbCode = nameToCode.get(icbNameKey(onsName)) ?? '';
    const meta = icbCode ? icbMeta.get(icbCode) : undefined;
    return {
      ...f,
      properties: {
        ...f.properties,
        icb_code: icbCode,
        icb_name: meta?.icbName ?? onsName,
      },
    };
  });

  const icbs: IcbRecord[] = [...icbMeta.entries()]
    .map(([icbCode, { icbName, region }]) => {
      const feat = features.find((f) => f.properties.icb_code === icbCode);
      return {
        icbCode,
        icbName,
        nation: 'England' as const,
        region,
        onsCode: feat?.properties.ICB26CD ?? '',
      };
    })
    .sort((a, b) => a.icbName.localeCompare(b.icbName));

  return {
    geoJson: { type: 'FeatureCollection', features },
    icbs,
  };
}
