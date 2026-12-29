import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  CircleMarker,
  GeoJSON,
  MapContainer,
  Pane,
  Polyline,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import type { Nation } from '../lib/nation';
import type {
  CountyFeatureCollection,
  DotColorMode,
  IcbFeatureCollection,
  IcbRollup,
  MapGeographyMode,
  MergerIntel,
  MergerUrgency,
  Selection,
  TrustRecord,
} from '../types/territory';
import {
  COVERAGE_STATUS_LABEL,
  coverageStatusLabel,
  isCustomer,
  coverageStatusColor,
  penetrationFillColor,
} from '../lib/coverage';
import {
  MERGER_LEGEND,
  MERGER_NEUTRAL_COLOR,
  plainStatus,
  urgencyColor,
  urgencyLabel,
} from '../lib/merger';
import type { MergerGroupView } from '../data/mergerData';
import { shortenIcbName } from '../lib/displayNames';
import type { NonTrustMapGroup } from '../lib/nonTrustMapGroups';

const UK_BOUNDS: L.LatLngBoundsExpression = [
  [49.5, -8.2],
  [60.95, 2.5],
];

function MapResize({ layoutRevision }: { layoutRevision?: unknown }) {
  const map = useMap();
  useEffect(() => {
    const id = requestAnimationFrame(() => map.invalidateSize());
    const t = setTimeout(() => map.invalidateSize(), 200);
    const t2 = setTimeout(() => map.invalidateSize(), 400);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [map, layoutRevision]);
  return null;
}

function FitBounds({ bounds }: { bounds: L.LatLngBoundsExpression | null }) {
  const map = useMap();
  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 10 });
    } else {
      map.fitBounds(UK_BOUNDS, { padding: [24, 24] });
    }
  }, [map, bounds]);
  return null;
}

function zoomToRadiusScale(zoom: number): number {
  const lo = 5;
  const hi = 12;
  const u = Math.min(1, Math.max(0, (zoom - lo) / (hi - lo)));
  return 0.34 + u * 0.66;
}

interface CountyLayerProps {
  geojson: CountyFeatureCollection;
  selectedCounty: string | null;
  onSelectCounty: (county: string) => void;
}

function countyPathStyle(county: string, selectedCounty: string | null) {
  const selected = county === selectedCounty;
  return {
    fillColor: selected ? '#94a3b8' : '#e2e8f0',
    fillOpacity: selected ? 0.3 : 0.2,
    color: selected ? '#64748b' : '#cbd5e1',
    weight: selected ? 2 : 1,
  };
}

function CountyLayer({
  geojson,
  selectedCounty,
  onSelectCounty,
}: CountyLayerProps) {
  return (
    <GeoJSON
      key={selectedCounty ?? 'all'}
      data={geojson}
      style={(feature) =>
        countyPathStyle(feature?.properties?.county ?? '', selectedCounty)
      }
      onEachFeature={(feature, layer) => {
        const county = feature.properties.county;
        const path = layer as L.Path;
        layer.on({
          mouseover: () => {
            path.setStyle({
              fillColor: '#cbd5e1',
              fillOpacity: 0.28,
              color: '#94a3b8',
              weight: 1.75,
            });
          },
          mouseout: () => {
            path.setStyle(countyPathStyle(county, selectedCounty));
          },
          click: (e) => {
            L.DomEvent.stopPropagation(e);
            onSelectCounty(county);
          },
        });
        layer.bindTooltip(county, {
          sticky: true,
          direction: 'center',
          className: 'county-tooltip',
        });
      }}
    />
  );
}

interface IcbLayerProps {
  geojson: IcbFeatureCollection;
  icbRollups: Map<string, IcbRollup>;
  selectedIcbCode: string | null;
  /** When true, drop the penetration colours to a flat neutral so another layer (merger) can lead. */
  neutral: boolean;
  onSelectIcb: (icbCode: string) => void;
}

function icbPathStyle(
  icbCode: string,
  selectedIcbCode: string | null,
  icbRollups: Map<string, IcbRollup>,
  neutral: boolean,
) {
  const selected = icbCode === selectedIcbCode;
  const rollup = icbRollups.get(icbCode);
  const pct = rollup?.penetrationPct ?? 0;
  if (neutral) {
    return {
      fillColor: '#eef2f6',
      fillOpacity: selected ? 0.4 : 0.15,
      color: selected ? '#64748b' : '#cbd5e1',
      weight: selected ? 2 : 1,
    };
  }
  return {
    fillColor: penetrationFillColor(pct),
    fillOpacity: selected ? 0.72 : 0.55,
    color: selected ? '#0f172a' : '#64748b',
    weight: selected ? 2.5 : 1,
  };
}

function IcbLayer({
  geojson,
  icbRollups,
  selectedIcbCode,
  neutral,
  onSelectIcb,
}: IcbLayerProps) {
  return (
    <GeoJSON
      key={`${selectedIcbCode ?? 'all-icb'}-${neutral ? 'n' : 'c'}`}
      data={geojson}
      style={(feature) => {
        const code = feature?.properties?.icb_code ?? '';
        return icbPathStyle(code, selectedIcbCode, icbRollups, neutral);
      }}
      onEachFeature={(feature, layer) => {
        const code = feature.properties.icb_code;
        const name = feature.properties.icb_name;
        const rollup = icbRollups.get(code);
        const path = layer as L.Path;
        layer.on({
          mouseover: () => {
            path.setStyle({
              ...icbPathStyle(code, selectedIcbCode, icbRollups, neutral),
              fillOpacity: neutral ? 0.3 : 0.78,
              weight: 2,
            });
          },
          mouseout: () => {
            path.setStyle(icbPathStyle(code, selectedIcbCode, icbRollups, neutral));
          },
          click: (e) => {
            L.DomEvent.stopPropagation(e);
            if (code) onSelectIcb(code);
          },
        });
        const tip = rollup
          ? `${name}<br/>${rollup.allCustomers}/${rollup.totalTrusts} customers (${rollup.penetrationPct}%)`
          : name;
        layer.bindTooltip(tip, {
          sticky: true,
          direction: 'center',
          className: 'county-tooltip',
        });
      }}
    />
  );
}

interface TrustMarkersLayerProps {
  trusts: TrustRecord[];
  selection: Selection;
  dotColorMode: DotColorMode;
  mergerById: Map<string, MergerIntel>;
  isMergerUrgencyActive: (u: MergerUrgency) => boolean;
  emphasisGroup: string | null;
  onHoverGroup: (name: string | null) => void;
  onSelectTrust: (trustId: string) => void;
}

function TrustMarkersLayer({
  trusts,
  selection,
  dotColorMode,
  mergerById,
  isMergerUrgencyActive,
  emphasisGroup,
  onHoverGroup,
  onSelectTrust,
}: TrustMarkersLayerProps) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const zScale = zoomToRadiusScale(zoom);
  const mergerMode = dotColorMode === 'merger';

  return (
    <>
      {trusts.map((t) => {
        const sel = selection?.kind === 'trust' && selection.id === t.id;
        // In merger mode, colour by urgency; dim trusts with no signal or filtered out.
        const rawMerger = mergerMode ? mergerById.get(t.id) ?? null : null;
        const active = rawMerger != null && isMergerUrgencyActive(rawMerger.urgency);
        const merger = active ? rawMerger : null;
        const inMerger = active;
        const isCust = isCustomer(t.coverageStatus);
        // Group emphasis: when a group is focused/hovered, spotlight it and fade the rest.
        const spotlight = mergerMode && emphasisGroup != null && merger?.group === emphasisGroup;
        const shadowed = mergerMode && emphasisGroup != null && !spotlight;
        const dimmed = mergerMode && (!active || shadowed);
        const fill = mergerMode
          ? merger
            ? urgencyColor(merger.urgency)
            : MERGER_NEUTRAL_COLOR
          : coverageStatusColor(t.coverageStatus);
        const lapsed = !mergerMode && t.coverageStatus === 'Lapsed';
        const baseRadius = mergerMode
          ? inMerger
            ? spotlight
              ? 11
              : 9
            : 3.5
          : isCust
            ? 9
            : lapsed
              ? 8
              : 7;
        const base = sel ? baseRadius + 2 : baseRadius;
        const radius = Math.max(2.5, Math.round(base * zScale));
        const stroke = sel
          ? Math.max(1.5, 2.2 * zScale)
          : Math.max(0.8, 1.1 * zScale);
        // In merger mode, the ring encodes customer footprint:
        // dark ring = existing customer, white ring = whitespace/prospect.
        const mergerRing = mergerMode && active ? (isCust ? '#0f172a' : '#ffffff') : null;
        const basePath = lapsed
          ? {
              fillColor: '#fff7ed',
              fillOpacity: sel ? 0.55 : 0.35,
              color: fill,
              weight: sel ? stroke + 1 : stroke + 1.2,
            }
          : {
              fillColor: fill,
              fillOpacity: shadowed
                ? 0.2
                : dimmed
                  ? sel
                    ? 0.7
                    : 0.35
                  : sel
                    ? 1
                    : zoom <= 6
                      ? 0.9
                      : 0.95,
              color: sel ? '#0f172a' : dimmed ? '#e5e7eb' : mergerRing ?? '#ffffff',
              weight: mergerRing === '#0f172a' ? stroke + 1.6 : sel ? stroke + 0.5 : stroke + 0.8,
            };
        const approx =
          t.coordPrecision === 'approx_postcode_district_centroid';
        return (
          <CircleMarker
            key={t.id}
            center={[t.lat, t.lng]}
            radius={radius}
            pathOptions={basePath}
            eventHandlers={{
              mouseover: (e) => {
                const layer = e.target;
                layer.setStyle({
                  ...basePath,
                  fillOpacity: 1,
                  weight: stroke + 0.6,
                  color: '#0f172a',
                });
                layer.bringToFront();
                if (merger) onHoverGroup(merger.group);
              },
              mouseout: (e) => {
                e.target.setStyle(basePath);
                if (merger) onHoverGroup(null);
              },
              click: (e) => {
                L.DomEvent.stopPropagation(e);
                onSelectTrust(t.id);
              },
            }}
          >
            <Tooltip
              pane="tooltipPane"
              direction="top"
              offset={[0, -8]}
              opacity={1}
              className="trust-tooltip"
            >
              <div className="map-tooltip">
                <strong>{t.trustName}</strong>
                {mergerMode ? (
                  merger ? (
                    <>
                      <div className="map-tooltip-coverage">
                        <span
                          className="merger-urgency-dot"
                          style={{ backgroundColor: urgencyColor(merger.urgency) }}
                          aria-hidden
                        />
                        <span>
                          {urgencyLabel(merger.urgency)} · {merger.score}/
                          {merger.maxScore}
                        </span>
                      </div>
                      <div className="map-tooltip-org">{merger.group}</div>
                      {merger.status && (
                        <div className="map-tooltip-flags">{plainStatus(merger.status)}</div>
                      )}
                    </>
                  ) : (
                    <div className="map-tooltip-coverage">
                      <span>No merger signal</span>
                    </div>
                  )
                ) : (
                  <>
                    <div className="map-tooltip-coverage">
                      <span>{coverageStatusLabel(t.coverageStatus)}</span>
                    </div>
                    {t.isCustomer && (
                      <div className="map-tooltip-products">
                        Identity: {t.identityProductCount} · IT operations:{' '}
                        {t.itOpsProductCount}
                      </div>
                    )}
                    {approx && (
                      <div className="map-tooltip-flags">
                        Approximate location (postcode district)
                      </div>
                    )}
                  </>
                )}
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </>
  );
}

interface NonTrustMarkersLayerProps {
  groups: NonTrustMapGroup[];
  selection: Selection;
  onSelectGroup: (icbCode: string, memberIds: string[]) => void;
}

function NonTrustMarkersLayer({
  groups,
  selection,
  onSelectGroup,
}: NonTrustMarkersLayerProps) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const zScale = zoomToRadiusScale(zoom);

  return (
    <>
      {groups.map((group) => {
        const memberIds = group.members.map((m) => m.id);
        const sel =
          (selection?.kind === 'non_trust_group' &&
            selection.icbCode === group.icbCode) ||
          (selection?.kind === 'trust' && memberIds.includes(selection.id));
        const fill = coverageStatusColor('Non-trust customer');
        const baseRadius = 9;
        const radius = Math.max(2.5, Math.round((sel ? baseRadius + 2 : baseRadius) * zScale));
        const stroke = sel
          ? Math.max(1.5, 2.2 * zScale)
          : Math.max(0.8, 1.1 * zScale);
        const basePath = {
          fillColor: fill,
          fillOpacity: sel ? 1 : zoom <= 6 ? 0.9 : 0.95,
          color: sel ? '#0f172a' : '#ffffff',
          weight: sel ? stroke + 0.5 : stroke + 0.8,
        };
        const integrated = group.members.length > 1;

        return (
          <CircleMarker
            key={group.key}
            center={[group.lat, group.lng]}
            radius={radius}
            pathOptions={basePath}
            eventHandlers={{
              click: (e) => {
                L.DomEvent.stopPropagation(e);
                onSelectGroup(
                  group.icbCode,
                  group.members.map((m) => m.id),
                );
              },
            }}
          >
            <Tooltip
              pane="tooltipPane"
              direction="top"
              offset={[0, -8]}
              opacity={1}
              className="trust-tooltip"
            >
              <div className="map-tooltip">
                <strong>{shortenIcbName(group.icbName)}</strong>
                <div className="map-tooltip-org">
                  {group.members.length} non-trust customer
                  {group.members.length === 1 ? '' : 's'} (NHS England)
                  {integrated ? ' · shared pin' : ''}
                </div>
                <ul className="map-tooltip-org-list">
                  {group.members.map((m) => (
                    <li key={m.id}>{m.trustName}</li>
                  ))}
                </ul>
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </>
  );
}

interface MergerConnectionsLayerProps {
  groups: MergerGroupView[];
  isMergerUrgencyActive: (u: MergerUrgency) => boolean;
  emphasisGroup: string | null;
  focusedGroup: string | null;
  onFocusGroup: (name: string | null) => void;
  onHoverGroup: (name: string | null) => void;
}

/**
 * Draws every merger group as a small hub-and-spoke cluster (member trusts →
 * group hub). All groups are shown so you can see the whole merger landscape;
 * the one you hover/focus is bolded and gets a name label, the rest stay quiet.
 */
function MergerConnectionsLayer({
  groups,
  isMergerUrgencyActive,
  emphasisGroup,
  focusedGroup,
  onFocusGroup,
  onHoverGroup,
}: MergerConnectionsLayerProps) {
  const visible = groups.filter(
    (g) => g.members.length >= 2 && isMergerUrgencyActive(g.urgency),
  );
  return (
    <>
      {visible.map((g) => {
        const color = urgencyColor(g.urgency);
        const emphasised = emphasisGroup === g.name;
        const faded = emphasisGroup != null && !emphasised;
        return (
          <MergerGroupConnection
            key={g.name}
            group={g}
            color={color}
            emphasised={emphasised}
            faded={faded}
            focusedGroup={focusedGroup}
            onFocusGroup={onFocusGroup}
            onHoverGroup={onHoverGroup}
          />
        );
      })}
    </>
  );
}

function MergerGroupConnection({
  group: g,
  color,
  emphasised,
  faded,
  focusedGroup,
  onFocusGroup,
  onHoverGroup,
}: {
  group: MergerGroupView;
  color: string;
  emphasised: boolean;
  faded: boolean;
  focusedGroup: string | null;
  onFocusGroup: (name: string | null) => void;
  onHoverGroup: (name: string | null) => void;
}) {
  const lineOpacity = faded ? 0.12 : emphasised ? 0.9 : 0.45;
  const lineWeight = emphasised ? 3.5 : 1.75;
  return (
    <>
      {g.members.map((m) => (
        <Polyline
          key={m.id}
          positions={[[m.lat, m.lng], g.centroid]}
          pathOptions={{ color, weight: lineWeight, opacity: lineOpacity }}
        />
      ))}
      <CircleMarker
        center={g.centroid}
        radius={emphasised ? 7 : 4.5}
        pathOptions={{
          color: emphasised ? '#0f172a' : '#ffffff',
          weight: emphasised ? 2 : 1.25,
          fillColor: color,
          fillOpacity: faded ? 0.35 : 1,
        }}
        eventHandlers={{
          click: (e) => {
            L.DomEvent.stopPropagation(e);
            onFocusGroup(focusedGroup === g.name ? null : g.name);
          },
          mouseover: () => onHoverGroup(g.name),
          mouseout: () => onHoverGroup(null),
        }}
      >
        {emphasised ? (
          <Tooltip permanent direction="top" offset={[0, -6]} opacity={1} className="merger-hub-label">
            <strong>{g.name}</strong>
            <div className="merger-hub-label-sub">
              {urgencyLabel(g.urgency)} · {g.members.length} trusts
            </div>
          </Tooltip>
        ) : (
          <Tooltip direction="top" offset={[0, -6]} opacity={1} className="merger-hub-label">
            <strong>{g.name}</strong>
            <div className="merger-hub-label-sub">
              {urgencyLabel(g.urgency)} · {g.members.length} trusts
            </div>
          </Tooltip>
        )}
      </CircleMarker>
    </>
  );
}

export interface UkLeafletMapProps {
  trusts: TrustRecord[];
  nonTrustGroups: NonTrustMapGroup[];
  boundsTrusts: TrustRecord[];
  mapGeography: MapGeographyMode;
  dotColorMode: DotColorMode;
  mergerById: Map<string, MergerIntel>;
  mergerGroups: MergerGroupView[];
  /** Active stages; empty = show all. Drives which dots/connections are highlighted. */
  mergerFilter: MergerUrgency[];
  /** Group name currently focused (fly-to + highlight), or null. */
  focusedMergerGroup: string | null;
  /** Changes when sidebar opens/closes so Leaflet recalculates size. */
  layoutRevision?: unknown;
  onMapGeographyChange: (mode: MapGeographyMode) => void;
  onDotColorModeChange: (mode: DotColorMode) => void;
  onFocusMergerGroup: (name: string | null) => void;
  countiesGeoJson: CountyFeatureCollection;
  icbGeoJson: IcbFeatureCollection;
  /** UK coastline drawn as the background map (no tiles, works offline). */
  ukOutlineGeoJson: GeoJSON.FeatureCollection;
  icbRollups: Map<string, IcbRollup>;
  selection: Selection;
  selectedNation: Nation | null;
  selectedRegion: string | null;
  selectedCounty: string | null;
  selectedIcbCode: string | null;
  onSelectTrust: (trustId: string) => void;
  onSelectNonTrustGroup: (icbCode: string, memberIds: string[]) => void;
  onSelectCounty: (county: string) => void;
  onSelectIcb: (icbCode: string) => void;
}

const UK_LAND_STYLE: L.PathOptions = {
  fillColor: '#fafaf8',
  fillOpacity: 1,
  color: '#c3cacd',
  weight: 0.6,
};

const LEGEND_SWATCHES: { label: string; color: string; hollow?: boolean }[] = (
  [
    'Both',
    'Identity only',
    'IT ops only',
    'Non-trust customer',
    'Whitespace',
    'Lapsed',
  ] as const
).map((status) => ({
  label: COVERAGE_STATUS_LABEL[status],
  color: coverageStatusColor(status),
  hollow: status === 'Lapsed',
}));

const PENETRATION_LEGEND = [
  { label: '0%', color: '#e5e8ec' },
  { label: '1–24%', color: '#a9d3e0' },
  { label: '25–49%', color: '#7cc0a4' },
  { label: '50–74%', color: '#e6bd6b' },
  { label: '75%+', color: '#d67f68' },
];

export function UkLeafletMap({
  trusts,
  nonTrustGroups,
  boundsTrusts,
  mapGeography,
  dotColorMode,
  mergerById,
  mergerGroups,
  mergerFilter,
  focusedMergerGroup,
  layoutRevision,
  onMapGeographyChange,
  onDotColorModeChange,
  onFocusMergerGroup,
  countiesGeoJson,
  icbGeoJson,
  ukOutlineGeoJson,
  icbRollups,
  selection,
  selectedNation,
  selectedRegion,
  selectedCounty,
  selectedIcbCode,
  onSelectTrust,
  onSelectNonTrustGroup,
  onSelectCounty,
  onSelectIcb,
}: UkLeafletMapProps) {
  const [mapReady, setMapReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMapReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Each stage is an on/off checkbox; a stage is shown when it's in the filter set.
  const isMergerUrgencyActive = (u: MergerUrgency) => mergerFilter.includes(u);

  // A group is emphasised when focused (click) or hovered; others fade.
  const [hoveredGroup, setHoveredGroup] = useState<string | null>(null);
  const emphasisGroup = focusedMergerGroup ?? hoveredGroup;

  const fitBounds = useMemo((): L.LatLngBoundsExpression | null => {
    // Focused merger group wins: fly to fit its member trusts.
    if (dotColorMode === 'merger' && focusedMergerGroup) {
      const group = mergerGroups.find((g) => g.name === focusedMergerGroup);
      if (group && group.members.length > 0) {
        const lats = group.members.map((m) => m.lat);
        const lngs = group.members.map((m) => m.lng);
        return [
          [Math.min(...lats), Math.min(...lngs)],
          [Math.max(...lats), Math.max(...lngs)],
        ];
      }
    }
    if (mapGeography === 'icb' && selectedIcbCode) {
      const feature = icbGeoJson.features.find(
        (f) => f.properties.icb_code === selectedIcbCode,
      );
      if (feature) {
        const layer = L.geoJSON(feature);
        const b = layer.getBounds();
        layer.remove();
        if (b.isValid()) return b;
      }
    }
    if (mapGeography === 'county' && selectedCounty) {
      const feature = countiesGeoJson.features.find(
        (f) => f.properties.county === selectedCounty,
      );
      if (feature) {
        const layer = L.geoJSON(feature);
        const b = layer.getBounds();
        layer.remove();
        if (b.isValid()) return b;
      }
    }
    const scoped = boundsTrusts.filter((t) => {
      if (selectedNation && t.nation !== selectedNation) return false;
      if (selectedRegion && t.region !== selectedRegion) return false;
      return true;
    });
    if (scoped.length === 0) return null;
    const lats = scoped.map((t) => t.lat);
    const lngs = scoped.map((t) => t.lng);
    return [
      [Math.min(...lats), Math.min(...lngs)],
      [Math.max(...lats), Math.max(...lngs)],
    ];
  }, [
    boundsTrusts,
    selectedNation,
    selectedRegion,
    selectedCounty,
    selectedIcbCode,
    mapGeography,
    countiesGeoJson,
    icbGeoJson,
    dotColorMode,
    focusedMergerGroup,
    mergerGroups,
  ]);

  const showEnglandPolygons =
    !selectedNation || selectedNation === 'England';
  const showIcbToggle = showEnglandPolygons;

  if (!mapReady) {
    return (
      <div className="map-wrap uk-map">
        <div className="leaflet-uk map-shell-fallback" role="status">
          Initialising map…
        </div>
      </div>
    );
  }

  return (
    <div className="map-wrap uk-map">
      <div className="map-vignette" aria-hidden="true" />
      <div
        className="map-geography-toggle map-colormode-toggle"
        role="group"
        aria-label="Dot colour"
      >
        <button
          type="button"
          className={`map-geo-btn${dotColorMode === 'coverage' ? ' is-active' : ''}`}
          onClick={() => onDotColorModeChange('coverage')}
          aria-pressed={dotColorMode === 'coverage'}
        >
          Coverage
        </button>
        <button
          type="button"
          className={`map-geo-btn${dotColorMode === 'merger' ? ' is-active' : ''}`}
          onClick={() => onDotColorModeChange('merger')}
          aria-pressed={dotColorMode === 'merger'}
        >
          Merger intel
        </button>
      </div>
      {showIcbToggle && (
        <div
          className="map-geography-toggle"
          role="group"
          aria-label="Map geography"
        >
          <button
            type="button"
            className={`map-geo-btn${mapGeography === 'county' ? ' is-active' : ''}`}
            onClick={() => onMapGeographyChange('county')}
            aria-pressed={mapGeography === 'county'}
          >
            County
          </button>
          <button
            type="button"
            className={`map-geo-btn${mapGeography === 'icb' ? ' is-active' : ''}`}
            onClick={() => onMapGeographyChange('icb')}
            aria-pressed={mapGeography === 'icb'}
          >
            ICB
          </button>
        </div>
      )}
      <MapContainer
        center={[54.2, -2.5]}
        zoom={6}
        minZoom={5}
        maxZoom={12}
        scrollWheelZoom
        className="leaflet-uk map-canvas"
      >
        <MapResize layoutRevision={layoutRevision} />
        <FitBounds bounds={fitBounds} />
        {/* Background map: UK land on a sea-coloured container. Not clickable,
            below the county and ICB layers. Natural Earth, public domain. */}
        <Pane name="basemap" style={{ zIndex: 200 }}>
          <GeoJSON
            data={ukOutlineGeoJson}
            interactive={false}
            style={UK_LAND_STYLE}
          />
        </Pane>
        {showEnglandPolygons && (
          <Pane name="geography" style={{ zIndex: 400 }}>
            {mapGeography === 'county' ? (
              <CountyLayer
                geojson={countiesGeoJson}
                selectedCounty={selectedCounty}
                onSelectCounty={onSelectCounty}
              />
            ) : (
              <IcbLayer
                geojson={icbGeoJson}
                icbRollups={icbRollups}
                selectedIcbCode={selectedIcbCode}
                neutral={dotColorMode === 'merger'}
                onSelectIcb={onSelectIcb}
              />
            )}
          </Pane>
        )}
        {dotColorMode === 'merger' && (
          <Pane name="merger-connections" style={{ zIndex: 450 }}>
            <MergerConnectionsLayer
              groups={mergerGroups}
              isMergerUrgencyActive={isMergerUrgencyActive}
              emphasisGroup={emphasisGroup}
              focusedGroup={focusedMergerGroup}
              onFocusGroup={onFocusMergerGroup}
              onHoverGroup={setHoveredGroup}
            />
          </Pane>
        )}
        <Pane name="trust-markers" style={{ zIndex: 500 }}>
          <TrustMarkersLayer
            trusts={trusts}
            selection={selection}
            dotColorMode={dotColorMode}
            mergerById={mergerById}
            isMergerUrgencyActive={isMergerUrgencyActive}
            emphasisGroup={emphasisGroup}
            onHoverGroup={setHoveredGroup}
            onSelectTrust={onSelectTrust}
          />
          {nonTrustGroups.length > 0 && (
            <NonTrustMarkersLayer
              groups={nonTrustGroups}
              selection={selection}
              onSelectGroup={onSelectNonTrustGroup}
            />
          )}
        </Pane>
      </MapContainer>
      <div
        className="map-legend-card map-legend-card--compact"
        role="group"
        aria-label={dotColorMode === 'merger' ? 'Merger legend' : 'Coverage legend'}
      >
        {dotColorMode === 'merger' ? (
          <>
            <p className="map-legend-title">Merger stage</p>
            <ul className="map-legend-list map-legend-list--key">
              {MERGER_LEGEND.map((item) => (
                <li key={item.label} className="map-legend-key">
                  <span
                    className="map-legend-swatch"
                    style={{ backgroundColor: item.color }}
                    aria-hidden
                  />
                  <span className="map-legend-label">{item.label}</span>
                </li>
              ))}
              <li className="map-legend-key">
                <span
                  className="map-legend-swatch"
                  style={{ backgroundColor: MERGER_NEUTRAL_COLOR }}
                  aria-hidden
                />
                <span className="map-legend-label">No signal</span>
              </li>
            </ul>
            <div className="merger-ring-key">
              <span className="merger-ring-sample merger-ring-sample--cust" aria-hidden />
              <span>customer</span>
              <span className="merger-ring-sample merger-ring-sample--white" aria-hidden />
              <span>whitespace</span>
            </div>
            <p className="map-legend-hint">Filter in the side panel →</p>
          </>
        ) : (
          <>
            <p className="map-legend-title">Coverage</p>
            <ul className="map-legend-list map-legend-list--key">
              {LEGEND_SWATCHES.map((item) => (
                <li key={item.label} className="map-legend-key">
                  <span
                    className={`map-legend-swatch${item.hollow ? ' map-legend-swatch--hollow' : ''}`}
                    style={
                      item.hollow
                        ? { borderColor: item.color, backgroundColor: '#fff7ed' }
                        : { backgroundColor: item.color }
                    }
                    aria-hidden
                  />
                  <span className="map-legend-label">{item.label}</span>
                </li>
              ))}
            </ul>
            {mapGeography === 'icb' && (
              <>
                <p className="map-legend-subtitle">ICB penetration</p>
                <ul
                  className="map-legend-list map-legend-list--penetration"
                  aria-label="ICB penetration scale"
                >
                  {PENETRATION_LEGEND.map((item) => (
                    <li key={item.label} className="map-legend-key">
                      <span
                        className="map-legend-swatch map-legend-swatch--sq"
                        style={{ backgroundColor: item.color }}
                        aria-hidden
                      />
                      <span className="map-legend-label">{item.label}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="map-legend-hint">
              {!showEnglandPolygons
                ? 'Use the NHS filter to focus Wales or Scotland'
                : mapGeography === 'county'
                  ? 'Click a county (England)'
                  : 'Click an ICB (England)'}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
