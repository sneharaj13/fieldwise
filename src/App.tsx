import { useCallback, useEffect, useMemo, useState } from 'react';
import { FilterBar } from './components/FilterBar';
import { MergerWorklist } from './components/MergerWorklist';
import { SummaryPanel } from './components/SummaryPanel';
import { UkLeafletMap } from './components/UkLeafletMap';
import { buildIcbRollups } from './data/icbRollups';
import { buildMergerIndex, buildMergerGroups } from './data/mergerData';
import { MERGER_URGENCIES } from './lib/merger';
import { mergerStageKey, suggest } from './lib/suggest';
import type { DataSettings } from './data/loadTerritory';
import {
  createTerritoryModel,
  type TerritoryModel,
} from './data/territoryModel';
import {
  filterTrusts,
  nonTrustInScope,
  trustsInScope,
  uniqueProducts,
  uniqueTrustTypes,
} from './data/transforms';
import { NationOverview } from './components/NationOverview';
import { exportTrustsCsv } from './lib/exportCsv';
import { uniqueDistributors, uniquePartners } from './lib/channel';
import { computeRollup } from './lib/coverage';
import { groupNonTrustForMap } from './lib/nonTrustMapGroups';
import { includesEnglandNonTrust } from './lib/orgLabels';
import { computeAllNationOverviews } from './lib/nationStats';
import type { Nation } from './lib/nation';
import type {
  CustomerFilterMode,
  DotColorMode,
  EntityKindFilter,
  MapGeographyMode,
  MergerUrgency,
  Selection,
  TrustRecord,
} from './types/territory';
import './App.css';

/** Always-visible line: the notice from settings.json and the snapshot date. */
function DataNotice({ settings }: { settings: DataSettings }) {
  return (
    <p className={`data-notice${settings.notice ? ' data-notice--warn' : ''}`} role="note">
      {settings.notice ? `${settings.notice} ` : ''}Data snapshot:{' '}
      {settings.snapshotLabel}.
    </p>
  );
}

function useTerritoryModel() {
  const [model, setModel] = useState<TerritoryModel | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    createTerritoryModel()
      .then((m) => {
        if (!cancelled) setModel(m);
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : 'Failed to load data');
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return { model, error };
}

export default function App() {
  const { model, error } = useTerritoryModel();
  const [selection, setSelection] = useState<Selection>(null);
  const [selectedNation, setSelectedNation] = useState<Nation | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [selectedCounty, setSelectedCounty] = useState<string | null>(null);
  const [selectedIcbCode, setSelectedIcbCode] = useState<string | null>(null);
  const [mapGeography, setMapGeography] = useState<MapGeographyMode>('county');
  const [dotColorMode, setDotColorMode] = useState<DotColorMode>('coverage');
  // All stages shown by default; each filter chip is an on/off checkbox.
  const [mergerFilter, setMergerFilter] = useState<MergerUrgency[]>([...MERGER_URGENCIES]);
  const [focusedMergerGroup, setFocusedMergerGroup] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [coverageMode, setCoverageMode] = useState<CustomerFilterMode>('all');
  const [products, setProducts] = useState<string[]>([]);
  const [trustTypes, setTrustTypes] = useState<string[]>([]);
  const [channels, setChannels] = useState<string[]>([]);
  const [partners, setPartners] = useState<string[]>([]);
  const [distributors, setDistributors] = useState<string[]>([]);
  const [entityKind, setEntityKind] = useState<EntityKindFilter>('all');

  const icbRollupsAll = useMemo(
    () => (model ? buildIcbRollups(model.bundle.trusts) : new Map()),
    [model],
  );

  const mergerIndex = useMemo(
    () =>
      buildMergerIndex(
        model?.bundle.trusts ?? [],
        model?.bundle.mergerFile ?? null,
      ),
    [model],
  );

  const mergerGroups = useMemo(
    () => (model ? buildMergerGroups(model.bundle.trusts, mergerIndex) : []),
    [model, mergerIndex],
  );

  const toggleMergerFilter = useCallback((u: MergerUrgency) => {
    setMergerFilter((prev) =>
      prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u],
    );
  }, []);
  const clearMergerFilter = useCallback(() => setMergerFilter([...MERGER_URGENCIES]), []);

  const handleDotColorModeChange = useCallback((mode: DotColorMode) => {
    setDotColorMode(mode);
    if (mode !== 'merger') setFocusedMergerGroup(null);
  }, []);

  // Next-best-action for any trust: coverage segment + its merger stage.
  const suggestForTrust = useCallback(
    (t: TrustRecord) =>
      suggest(t, mergerStageKey(mergerIndex.byId.get(t.id)?.urgency ?? null)),
    [mergerIndex],
  );

  const trustById = useMemo(() => {
    if (!model) return new Map<string, TrustRecord>();
    return new Map(
      [...model.bundle.trusts, ...model.bundle.nonTrustOrgs].map((t) => [t.id, t]),
    );
  }, [model]);

  const geographicTrusts = useMemo(() => {
    if (!model) return [];
    return trustsInScope(
      model.bundle,
      selectedNation,
      selectedRegion,
      selectedCounty,
      selectedIcbCode,
    );
  }, [model, selectedNation, selectedRegion, selectedCounty, selectedIcbCode]);

  const geographicNonTrust = useMemo(() => {
    if (!model) return [];
    return nonTrustInScope(
      model.bundle,
      selectedNation,
      selectedRegion,
      selectedCounty,
      selectedIcbCode,
    );
  }, [model, selectedNation, selectedRegion, selectedCounty, selectedIcbCode]);

  const geoFilter = useMemo(
    () => ({
      nation: selectedNation,
      region: selectedRegion,
      county: selectedCounty,
      icbCode: selectedIcbCode,
      coverage: coverageMode,
    }),
    [selectedNation, selectedRegion, selectedCounty, selectedIcbCode, coverageMode],
  );

  const filteredTrusts = useMemo(() => {
    if (!model || entityKind === 'non_trust') return [];
    return filterTrusts(model.bundle.trusts, {
      ...geoFilter,
      products,
      trustTypes,
      channels,
      partners,
      distributors,
    });
  }, [model, entityKind, geoFilter, products, trustTypes, channels, partners, distributors]);

  /** Sidebar trust list (independent of Show → trusts-only map mode). */
  const sidebarTrusts = useMemo(() => {
    if (!model) return [];
    return filterTrusts(model.bundle.trusts, {
      ...geoFilter,
      products,
      trustTypes,
      channels,
      partners,
      distributors,
    });
  }, [model, geoFilter, products, trustTypes, channels, partners, distributors]);

  /**
   * Non-trust orgs run through the same predicate as trusts so Channel /
   * Product / Type apply to them too (they carry purchase_type and products;
   * their blank trust_type and reseller mean a Type or Partner tick correctly
   * excludes them). Previously these filters silently skipped the 12 orgs.
   */
  const sidebarNonTrust = useMemo(() => {
    if (!model || !includesEnglandNonTrust(selectedNation)) return [];
    return filterTrusts(model.bundle.nonTrustOrgs, {
      ...geoFilter,
      products,
      trustTypes,
      channels,
      partners,
      distributors,
    });
  }, [model, selectedNation, geoFilter, products, trustTypes, channels, partners, distributors]);

  const sidebarWhitespaceTrusts = useMemo(() => {
    if (!model || !includesEnglandNonTrust(selectedNation)) return [];
    return filterTrusts(model.bundle.trusts, {
      ...geoFilter,
      coverage: 'whitespace',
      products,
      trustTypes,
      channels,
      partners,
      distributors,
    });
  }, [model, selectedNation, geoFilter, products, trustTypes, channels, partners, distributors]);

  /**
   * Map pins for non-trust orgs use the same filtered set as the count/sidebar,
   * gated by the Show mode — so the map matches the headline count (and 'Trusts
   * only' hides them).
   */
  const nonTrustForMap = useMemo(
    () => (entityKind === 'trusts' ? [] : sidebarNonTrust),
    [entityKind, sidebarNonTrust],
  );

  const nonTrustMapGroups = useMemo(
    () => groupNonTrustForMap(nonTrustForMap),
    [nonTrustForMap],
  );

  const nationOverviews = useMemo(
    () =>
      model
        ? computeAllNationOverviews(
            model.bundle.trusts,
            model.bundle.nonTrustOrgs,
            model.bundle.nations,
          )
        : [],
    [model],
  );

  const scopeRollup = useMemo(
    () => computeRollup(geographicTrusts),
    [geographicTrusts],
  );

  const icbRollup = selectedIcbCode
    ? icbRollupsAll.get(selectedIcbCode)
    : undefined;

  const productOptions = useMemo(
    () => (model ? uniqueProducts(model.bundle.trusts) : []),
    [model],
  );

  const trustTypeOptions = useMemo(
    () => (model ? uniqueTrustTypes(model.bundle.trusts) : []),
    [model],
  );

  const partnerOptions = useMemo(
    () => (model ? uniquePartners(model.bundle.trusts) : []),
    [model],
  );

  const distributorOptions = useMemo(
    () => (model ? uniqueDistributors(model.bundle.trusts) : []),
    [model],
  );

  const selectNation = useCallback((nation: Nation | null) => {
    setSelectedNation(nation);
    setSelectedRegion(null);
    setSelectedCounty(null);
    setSelectedIcbCode(null);
    setSelection(null);
    if (nation && nation !== 'England') {
      setMapGeography('county');
      setEntityKind((k) => (k === 'non_trust' ? 'all' : k));
    }
  }, []);

  const selectRegion = useCallback((region: string | null) => {
    setSelectedRegion(region);
    setSelectedCounty(null);
    setSelectedIcbCode(null);
    setSelection(region ? { kind: 'region', name: region } : null);
  }, []);

  const selectCounty = useCallback(
    (county: string | null, regionHint?: string | null) => {
      setSelectedCounty(county);
      setSelectedIcbCode(null);
      if (county) {
        setSelection({ kind: 'county', name: county });
        return;
      }
      const region = regionHint ?? selectedRegion;
      if (region) {
        setSelection({ kind: 'region', name: region });
      } else {
        setSelection(null);
      }
    },
    [selectedRegion],
  );

  const selectIcb = useCallback(
    (icbCode: string | null) => {
      setSelectedIcbCode(icbCode);
      setSelectedCounty(null);
      if (icbCode) {
        const trust =
          model?.bundle.trusts.find((t) => t.icbCode === icbCode) ??
          model?.bundle.nonTrustOrgs.find((t) => t.icbCode === icbCode);
        if (trust) {
          if (trust.nation !== selectedNation) setSelectedNation(trust.nation);
          if (trust.region !== selectedRegion) setSelectedRegion(trust.region);
        }
        if (!trust || trust.nation === 'England') {
          setMapGeography('icb');
        }
        setSelection({ kind: 'icb', icbCode });
        return;
      }
      if (selectedRegion) {
        setSelection({ kind: 'region', name: selectedRegion });
      } else {
        setSelection(null);
      }
    },
    [model, selectedNation, selectedRegion],
  );

  const selectTrust = useCallback(
    (id: string) => {
      const t = trustById.get(id);
      if (t) setSelectedNation(t.nation);
      setSelection({ kind: 'trust', id });
    },
    [trustById],
  );

  const selectNonTrustGroup = useCallback(
    (icbCode: string, memberIds: string[]) => {
      const first = trustById.get(memberIds[0] ?? '');
      if (first) {
        setSelectedNation(first.nation);
        setSelectedRegion(first.region);
        setSelectedIcbCode(icbCode);
        if (first.nation === 'England') setMapGeography('icb');
      }
      setSelection({ kind: 'non_trust_group', icbCode, memberIds });
    },
    [trustById],
  );

  const onCountyFromMap = useCallback(
    (county: string) => {
      const trust = model?.bundle.trusts.find((t) => t.county === county);
      if (trust) {
        if (trust.nation !== selectedNation) setSelectedNation(trust.nation);
        if (trust.region !== selectedRegion) setSelectedRegion(trust.region);
      }
      setSelectedIcbCode(null);
      setSelectedCounty(county);
      setMapGeography('county');
      setSelection({ kind: 'county', name: county });
    },
    [model, selectedNation, selectedRegion],
  );

  const onIcbFromMap = useCallback(
    (icbCode: string) => {
      selectIcb(icbCode);
    },
    [selectIcb],
  );

  const clearAll = useCallback(() => {
    setSelection(null);
    setSelectedNation(null);
    setSelectedRegion(null);
    setSelectedCounty(null);
    setSelectedIcbCode(null);
    setCoverageMode('all');
    setProducts([]);
    setTrustTypes([]);
    setChannels([]);
    setPartners([]);
    setDistributors([]);
    setEntityKind('all');
  }, []);

  /**
   * Organisations actually shown for the current Show mode: trusts plus the
   * non-trust orgs (ICBs/legacy) when they are in scope. In 'non_trust' mode
   * filteredTrusts is empty, so the count reflects only the non-trust orgs
   * (previously the counter read 0 here).
   */
  const matchedOrgs = useMemo(
    () => [
      ...filteredTrusts,
      ...(entityKind === 'trusts' ? [] : sidebarNonTrust),
    ],
    [filteredTrusts, entityKind, sidebarNonTrust],
  );

  const onExportCsv = useCallback(() => {
    const stamp = new Date().toISOString().slice(0, 10);
    exportTrustsCsv({
      trusts: matchedOrgs,
      filename: `nhs-orgs-${stamp}.csv`,
    });
  }, [matchedOrgs]);

  const trustRecord =
    selection?.kind === 'trust' ? trustById.get(selection.id) : undefined;

  if (error) {
    return (
      <div className="app-shell">
        <header className="app-header">
          <h1>Fieldwise</h1>
        </header>
        <p className="load-error">{error}</p>
      </div>
    );
  }

  if (!model) {
    return (
      <div className="app-shell">
        <header className="app-header">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <div>
              <h1>Fieldwise</h1>
              <p className="tagline">Loading territory data…</p>
            </div>
          </div>
        </header>
        <div className="map-placeholder">Preparing map…</div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <h1>Fieldwise</h1>
            <p className="tagline tagline--minimal">
              Plan field visits: where your customers sit across NHS England,
              Scotland and Wales, with a whitespace view of non-customer trusts
              and a suggested next action for each. Select the filters
              to explore coverage by region, customer status, product and
              vertical.
            </p>
            <DataNotice settings={model.bundle.settings} />
            <NationOverview stats={nationOverviews} />
          </div>
        </div>
      </header>

      <FilterBar
        entityKind={entityKind}
        onEntityKind={setEntityKind}
        coverageMode={coverageMode}
        onCoverageMode={setCoverageMode}
        nationOptions={model.bundle.nations}
        selectedNation={selectedNation}
        onNation={selectNation}
        selectedRegion={selectedRegion}
        onRegion={selectRegion}
        selectedCounty={selectedCounty}
        onCounty={selectCounty}
        selectedIcbCode={selectedIcbCode}
        onIcb={selectIcb}
        regionOptions={
          selectedNation
            ? (model.bundle.regionsByNation.get(selectedNation) ?? [])
            : model.bundle.regions
        }
        icbOptions={model.bundle.icbs.filter((i) => i.nation === 'England')}
        trustsForScope={model.bundle.trusts}
        products={products}
        onProducts={setProducts}
        trustTypes={trustTypes}
        onTrustTypes={setTrustTypes}
        channels={channels}
        onChannels={setChannels}
        partners={partners}
        onPartners={setPartners}
        distributors={distributors}
        onDistributors={setDistributors}
        productOptions={productOptions}
        trustTypeOptions={trustTypeOptions}
        partnerOptions={partnerOptions}
        distributorOptions={distributorOptions}
        matchedTrustCount={matchedOrgs.length}
        trusts={model.bundle.trusts}
        nonTrustOrgs={model.bundle.nonTrustOrgs}
        onSelectTrust={selectTrust}
        onSelectRegion={(name) => {
          const trust = model.bundle.trusts.find((t) => t.region === name);
          if (trust) setSelectedNation(trust.nation);
          selectRegion(name);
        }}
        onSelectCounty={(name) => {
          const trust = model.bundle.trusts.find((t) => t.county === name);
          if (trust) {
            setSelectedNation(trust.nation);
            setSelectedRegion(trust.region);
          }
          selectCounty(name);
        }}
        onSelectIcb={(code) => selectIcb(code)}
        onExportCsv={onExportCsv}
        onClearAll={clearAll}
      />

      <main
        className={`app-main${sidebarOpen ? '' : ' is-sidebar-collapsed'}`}
      >
        <section className="map-section" aria-label="UK territory map">
          <h2 className="section-heading visually-hidden">Territory map</h2>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setSidebarOpen((o) => !o)}
            aria-expanded={sidebarOpen}
            aria-controls="territory-summary-panel"
            title={sidebarOpen ? 'Hide summary panel' : 'Show summary panel'}
          >
            <span className="sidebar-toggle-label">
              {sidebarOpen ? 'Hide panel' : 'Summary'}
            </span>
            <span className="sidebar-toggle-icon" aria-hidden>
              {sidebarOpen ? '▸' : '◂'}
            </span>
          </button>
          <UkLeafletMap
            trusts={filteredTrusts}
            nonTrustGroups={nonTrustMapGroups}
            boundsTrusts={[...geographicTrusts, ...geographicNonTrust]}
            mapGeography={mapGeography}
            dotColorMode={dotColorMode}
            mergerById={mergerIndex.byId}
            mergerGroups={mergerGroups}
            mergerFilter={mergerFilter}
            focusedMergerGroup={focusedMergerGroup}
            layoutRevision={sidebarOpen}
            onMapGeographyChange={setMapGeography}
            onDotColorModeChange={handleDotColorModeChange}
            onFocusMergerGroup={setFocusedMergerGroup}
            countiesGeoJson={model.bundle.countiesGeoJson}
            ukOutlineGeoJson={model.bundle.ukOutlineGeoJson}
            icbGeoJson={model.bundle.icbGeoJson}
            icbRollups={icbRollupsAll}
            selection={selection}
            selectedNation={selectedNation}
            selectedRegion={selectedRegion}
            selectedCounty={selectedCounty}
            selectedIcbCode={selectedIcbCode}
            onSelectTrust={selectTrust}
            onSelectNonTrustGroup={selectNonTrustGroup}
            onSelectCounty={onCountyFromMap}
            onSelectIcb={onIcbFromMap}
          />
        </section>
        <aside
          id="territory-summary-panel"
          className={`summary-panel-wrap${sidebarOpen ? ' is-open' : ''}`}
          aria-hidden={!sidebarOpen}
        >
          {dotColorMode === 'merger' && (
            <MergerWorklist
              groups={mergerGroups}
              mergerFilter={mergerFilter}
              focusedGroup={focusedMergerGroup}
              trustById={trustById}
              generatedAt={mergerIndex.generatedAt}
              onToggleFilter={toggleMergerFilter}
              onClearFilter={clearMergerFilter}
              onFocusGroup={setFocusedMergerGroup}
              onSelectTrust={selectTrust}
            />
          )}
          {(dotColorMode !== 'merger' || selection?.kind === 'trust') && (
            <SummaryPanel
              selection={selection}
              selectedNation={selectedNation}
              selectedRegion={selectedRegion}
              selectedCounty={selectedCounty}
              selectedIcbCode={selectedIcbCode}
              entityKind={entityKind}
              scopeRollup={scopeRollup}
              icbRollup={icbRollup}
              filteredTrusts={sidebarTrusts}
              filteredNonTrustOrgs={sidebarNonTrust}
              whitespaceTrusts={sidebarWhitespaceTrusts}
              trustById={trustById}
              trust={trustRecord}
              suggestForTrust={suggestForTrust}
              snapshotDate={model.bundle.settings.snapshotDate}
              snapshotLabel={model.bundle.settings.snapshotLabel}
              onSelectTrust={selectTrust}
              onClear={clearAll}
            />
          )}
        </aside>
      </main>
    </div>
  );
}
