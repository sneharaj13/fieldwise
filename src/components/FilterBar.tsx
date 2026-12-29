import { ALL_NHS_LABEL, NHS_LABEL, type Nation } from '../lib/nation';
import {
  coverageAllLabel,
  includesEnglandNonTrust,
  orgPlural,
} from '../lib/orgLabels';
import { COVERAGE_FILTER_LABEL } from '../lib/coverage';
import { CHANNEL_OPTIONS } from '../lib/channel';
import type {
  CustomerFilterMode,
  EntityKindFilter,
  IcbRecord,
  TrustRecord,
} from '../types/territory';
import { CheckboxDropdown } from './CheckboxDropdown';
import { SearchBar } from './SearchBar';

const COVERAGE_MODE_ORDER: CustomerFilterMode[] = [
  'all',
  'customers',
  'identity_any',
  'it_ops_any',
  'identity_only',
  'it_ops_only',
  'both',
  'whitespace',
  'lapsed',
  'has_expired',
];

function coverageLabel(
  mode: CustomerFilterMode,
  nation: Nation | null,
): string {
  if (mode === 'all') {
    const base = coverageAllLabel(nation);
    return includesEnglandNonTrust(nation)
      ? `${base} & other customers`
      : base;
  }
  return COVERAGE_FILTER_LABEL[mode];
}

function formatIcbName(name: string): string {
  return name
    .replace(/^NHS /i, '')
    .replace(/ INTEGRATED CARE BOARD$/i, '');
}

export interface FilterBarProps {
  entityKind: EntityKindFilter;
  onEntityKind: (k: EntityKindFilter) => void;
  coverageMode: CustomerFilterMode;
  onCoverageMode: (m: CustomerFilterMode) => void;
  nationOptions: Nation[];
  selectedNation: Nation | null;
  onNation: (nation: Nation | null) => void;
  selectedRegion: string | null;
  onRegion: (region: string | null) => void;
  selectedCounty: string | null;
  onCounty: (county: string | null) => void;
  selectedIcbCode: string | null;
  onIcb: (icbCode: string | null) => void;
  regionOptions: string[];
  trustsForScope: TrustRecord[];
  icbOptions: IcbRecord[];
  products: string[];
  onProducts: (p: string[]) => void;
  trustTypes: string[];
  onTrustTypes: (t: string[]) => void;
  channels: string[];
  onChannels: (c: string[]) => void;
  partners: string[];
  onPartners: (p: string[]) => void;
  distributors: string[];
  onDistributors: (d: string[]) => void;
  productOptions: string[];
  trustTypeOptions: string[];
  partnerOptions: string[];
  distributorOptions: string[];
  matchedTrustCount: number;
  trusts: TrustRecord[];
  nonTrustOrgs: TrustRecord[];
  onSelectTrust: (id: string) => void;
  onSelectRegion: (name: string) => void;
  onSelectCounty: (name: string) => void;
  onSelectIcb: (icbCode: string) => void;
  onExportCsv: () => void;
  onClearAll: () => void;
}

const ENTITY_KIND_LABEL: Record<EntityKindFilter, string> = {
  all: 'Trusts and other customers',
  trusts: 'Trusts only',
  non_trust: 'Other customers only',
};

export function FilterBar({
  entityKind,
  onEntityKind,
  coverageMode,
  onCoverageMode,
  nationOptions,
  selectedNation,
  onNation,
  selectedRegion,
  onRegion,
  selectedCounty,
  onCounty,
  selectedIcbCode,
  onIcb,
  regionOptions,
  trustsForScope,
  icbOptions,
  products,
  onProducts,
  trustTypes,
  onTrustTypes,
  channels,
  onChannels,
  partners,
  onPartners,
  distributors,
  onDistributors,
  productOptions,
  trustTypeOptions,
  partnerOptions,
  distributorOptions,
  matchedTrustCount,
  trusts,
  nonTrustOrgs,
  onSelectTrust,
  onSelectRegion,
  onSelectCounty,
  onSelectIcb,
  onExportCsv,
  onClearAll,
}: FilterBarProps) {
  const trustPool = selectedNation
    ? trustsForScope.filter((t) => t.nation === selectedNation)
    : trustsForScope;

  const visibleCounties = [
    ...new Set(
      (selectedRegion
        ? trustPool.filter((t) => t.region === selectedRegion)
        : trustPool
      ).map((t) => t.county),
    ),
  ]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  const visibleIcbs = selectedRegion
    ? icbOptions.filter((i) => i.region === selectedRegion)
    : icbOptions;

  const showIcbFilter =
    (!selectedNation || selectedNation === 'England') && visibleIcbs.length > 0;

  const showOrgKindFilter = includesEnglandNonTrust(selectedNation);
  const showNonTrustData = includesEnglandNonTrust(selectedNation);
  const nhsScopeLabel = selectedNation ? NHS_LABEL[selectedNation] : ALL_NHS_LABEL;

  const icbNameByCode = new Map(
    icbOptions.map((i) => [i.icbCode, formatIcbName(i.icbName)]),
  );

  type Chip = { key: string; label: string; onRemove: () => void };
  const chips: Chip[] = [];
  if (selectedNation)
    chips.push({
      key: 'nation',
      label: NHS_LABEL[selectedNation],
      onRemove: () => onNation(null),
    });
  if (entityKind !== 'all')
    chips.push({
      key: 'show',
      label: `Show · ${ENTITY_KIND_LABEL[entityKind]}`,
      onRemove: () => onEntityKind('all'),
    });
  if (coverageMode !== 'all')
    chips.push({
      key: 'coverage',
      label: `Coverage · ${COVERAGE_FILTER_LABEL[coverageMode]}`,
      onRemove: () => onCoverageMode('all'),
    });
  if (selectedRegion)
    chips.push({
      key: 'region',
      label: `Region · ${selectedRegion}`,
      onRemove: () => onRegion(null),
    });
  if (selectedCounty)
    chips.push({
      key: 'county',
      label: `Area · ${selectedCounty}`,
      onRemove: () => onCounty(null),
    });
  if (selectedIcbCode)
    chips.push({
      key: 'icb',
      label: `ICB · ${icbNameByCode.get(selectedIcbCode) ?? selectedIcbCode}`,
      onRemove: () => onIcb(null),
    });
  for (const t of trustTypes)
    chips.push({
      key: `type:${t}`,
      label: `Type · ${t}`,
      onRemove: () => onTrustTypes(trustTypes.filter((x) => x !== t)),
    });
  for (const p of products)
    chips.push({
      key: `prod:${p}`,
      label: `Product · ${p}`,
      onRemove: () => onProducts(products.filter((x) => x !== p)),
    });
  for (const c of channels)
    chips.push({
      key: `chan:${c}`,
      label: `Channel · ${c}`,
      onRemove: () => onChannels(channels.filter((x) => x !== c)),
    });
  for (const p of partners)
    chips.push({
      key: `partner:${p}`,
      label: `Partner · ${p}`,
      onRemove: () => onPartners(partners.filter((x) => x !== p)),
    });
  for (const d of distributors)
    chips.push({
      key: `dist:${d}`,
      label: `Distributor · ${d}`,
      onRemove: () => onDistributors(distributors.filter((x) => x !== d)),
    });

  return (
    <div className="filter-bar" role="toolbar" aria-label="Filters">
      <div className="filter-row filter-row-primary">
        <SearchBar
          selectedNation={selectedNation}
          trusts={entityKind === 'non_trust' ? [] : trusts}
          nonTrustOrgs={
            entityKind === 'trusts' || !showNonTrustData ? [] : nonTrustOrgs
          }
          regions={regionOptions}
          counties={visibleCounties}
          icbs={showIcbFilter ? visibleIcbs : []}
          onSelectTrust={onSelectTrust}
          onSelectRegion={onSelectRegion}
          onSelectCounty={onSelectCounty}
          onSelectIcb={onSelectIcb}
        />
        <div
          className="filter-result-count"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="filter-result-count-value">{matchedTrustCount}</span>
          <span className="filter-result-count-label">
            {orgPlural(selectedNation, matchedTrustCount)} matching filters
          </span>
        </div>
        <button
          type="button"
          className="export-btn export-btn--secondary"
          onClick={onExportCsv}
          disabled={matchedTrustCount === 0}
        >
          Export CSV
        </button>
      </div>

      {chips.length > 0 && (
        <div className="active-filters" aria-label="Active filters">
          <span className="active-filters-label">Filters</span>
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              className="filter-chip"
              onClick={c.onRemove}
              title={`Remove ${c.label}`}
            >
              <span className="filter-chip-label">{c.label}</span>
              <span className="filter-chip-x" aria-hidden>
                ×
              </span>
            </button>
          ))}
          <button
            type="button"
            className="filter-clear-all"
            onClick={onClearAll}
          >
            Clear all
          </button>
        </div>
      )}

      <div className="filter-groups">
        <div className="filter-group" role="group" aria-label="Where">
          <span className="filter-group-label">Where</span>
          <div className="filter-group-fields">
            <label className="filter-field filter-field-stack">
              <span className="filter-label">NHS</span>
              <select
                className="filter-select-full"
                value={selectedNation ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  onNation(v ? (v as Nation) : null);
                }}
                aria-label="NHS organisation"
              >
                <option value="">{ALL_NHS_LABEL}</option>
                {nationOptions.map((n) => (
                  <option key={n} value={n}>
                    {NHS_LABEL[n]}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-field filter-field-stack">
              <span className="filter-label">Region</span>
              <select
                className="filter-select-full"
                value={selectedRegion ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  onRegion(v || null);
                }}
              >
                <option value="">
                  {selectedNation
                    ? `All regions in ${nhsScopeLabel}`
                    : 'All regions'}
                </option>
                {regionOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="filter-field filter-field-stack">
              <span className="filter-label">
                {!selectedNation
                  ? 'County / area'
                  : selectedNation === 'Wales' || selectedNation === 'Scotland'
                    ? 'Local area'
                    : 'County'}
              </span>
              <select
                className="filter-select-full"
                value={selectedCounty ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  onCounty(v || null);
                }}
              >
                <option value="">
                  {selectedRegion
                    ? 'All areas in region'
                    : selectedNation
                      ? `All areas in ${nhsScopeLabel}`
                      : 'All counties / areas'}
                </option>
                {visibleCounties.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            {showIcbFilter && (
              <label className="filter-field filter-field-stack">
                <span className="filter-label">ICB</span>
                <select
                  className="filter-select-full"
                  value={selectedIcbCode ?? ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    onIcb(v || null);
                  }}
                >
                  <option value="">
                    {selectedRegion ? 'All ICBs in region' : 'All ICBs'}
                  </option>
                  {visibleIcbs.map((i) => (
                    <option key={i.icbCode} value={i.icbCode}>
                      {formatIcbName(i.icbName)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>

        <div className="filter-group" role="group" aria-label="Segment">
          <span className="filter-group-label">Segment</span>
          <div className="filter-group-fields">
            {showOrgKindFilter && (
              <label className="filter-field filter-field-stack">
                <span className="filter-label">Show</span>
                <select
                  className="filter-select-full"
                  value={entityKind}
                  onChange={(e) =>
                    onEntityKind(e.target.value as EntityKindFilter)
                  }
                >
                  <option value="all">Trusts and other customers</option>
                  <option value="trusts">Trusts only</option>
                  <option value="non_trust">
                    Other customers only (ICBs, legacy)
                  </option>
                </select>
              </label>
            )}
            <label className="filter-field filter-field-stack">
              <span className="filter-label">Coverage</span>
              <select
                className="filter-select-full"
                value={coverageMode}
                onChange={(e) =>
                  onCoverageMode(e.target.value as CustomerFilterMode)
                }
              >
                {COVERAGE_MODE_ORDER.map((id) => (
                  <option key={id} value={id}>
                    {coverageLabel(id, selectedNation)}
                  </option>
                ))}
              </select>
            </label>
            <div className="filter-field filter-field-stack filter-field-dropdown">
              <span className="filter-label">Type</span>
              <CheckboxDropdown
                options={trustTypeOptions.map((tt) => ({
                  value: tt,
                  label: tt,
                }))}
                selected={trustTypes}
                onChange={onTrustTypes}
                summaryEmpty="All"
                maxPanelHeight="10rem"
              />
            </div>
            <div className="filter-field filter-field-stack filter-field-dropdown">
              <span className="filter-label">Product</span>
              <CheckboxDropdown
                options={productOptions.map((p) => ({
                  value: p,
                  label: p,
                }))}
                selected={products}
                onChange={onProducts}
                summaryEmpty="All"
                maxPanelHeight="12rem"
                className="checkbox-dropdown-product"
              />
            </div>
          </div>
        </div>

        <div className="filter-group" role="group" aria-label="Channel">
          <span className="filter-group-label">Channel</span>
          <div className="filter-group-fields">
            <div className="filter-field filter-field-stack filter-field-dropdown">
              <span className="filter-label">Channel</span>
              <CheckboxDropdown
                options={CHANNEL_OPTIONS.map((c) => ({ value: c, label: c }))}
                selected={channels}
                onChange={onChannels}
                summaryEmpty="All"
                maxPanelHeight="10rem"
              />
            </div>
            <div className="filter-field filter-field-stack filter-field-dropdown">
              <span className="filter-label">Partner</span>
              <CheckboxDropdown
                options={partnerOptions.map((p) => ({ value: p, label: p }))}
                selected={partners}
                onChange={onPartners}
                summaryEmpty="All"
                maxPanelHeight="12rem"
                className="checkbox-dropdown-product"
              />
            </div>
            {distributorOptions.length > 0 && (
              <div className="filter-field filter-field-stack filter-field-dropdown">
                <span className="filter-label">Distributor</span>
                <CheckboxDropdown
                  options={distributorOptions.map((d) => ({
                    value: d,
                    label: d,
                  }))}
                  selected={distributors}
                  onChange={onDistributors}
                  summaryEmpty="All"
                  maxPanelHeight="10rem"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
