import { ALL_NHS_LABEL, NHS_LABEL, nhsLabel, type Nation } from '../lib/nation';
import type {
  EntityKindFilter,
  IcbRollup,
  Selection,
  TerritoryRollup,
  TrustRecord,
} from '../types/territory';
import {
  includesEnglandNonTrust,
  orgSingular,
  panelKicker,
  orgPlural,
  panelListTitle,
  rollupTotalLabel,
  usesTrustTerminology,
} from '../lib/orgLabels';
import { commercialRows } from '../lib/channelDisplay';
import { suggestionTone, type Suggestion } from '../lib/suggest';
import { formatRenewal, renewalUrgency } from '../lib/expiryDisplay';
import {
  hasExpiredProducts,
  isCustomer,
  isNonTrustOrg,
  coverageStatusColor,
} from '../lib/coverage';
import {
  formatCoverageLabel,
  shortenCoverageLabel,
  shortenIcbName,
} from '../lib/displayNames';
import { ROLLUP_STAT_LABEL } from '../lib/coverage';

export interface SummaryPanelProps {
  selection: Selection;
  selectedNation: Nation | null;
  selectedRegion: string | null;
  selectedCounty: string | null;
  selectedIcbCode: string | null;
  entityKind: EntityKindFilter;
  scopeRollup: TerritoryRollup;
  icbRollup: IcbRollup | undefined;
  filteredTrusts: TrustRecord[];
  filteredNonTrustOrgs: TrustRecord[];
  whitespaceTrusts: TrustRecord[];
  trustById: Map<string, TrustRecord>;
  trust: TrustRecord | undefined;
  /** Next-best-action for a given trust (rule engine). */
  suggestForTrust: (t: TrustRecord) => Suggestion;
  /** The data's snapshot date: renewal countdowns count from it. */
  snapshotDate: Date;
  snapshotLabel: string;
  onSelectTrust: (id: string) => void;
  onClear: () => void;
}

function scopeTitle(
  selectedNation: Nation | null,
  selectedRegion: string | null,
  selectedCounty: string | null,
  selectedIcbCode: string | null,
  icbRollup: IcbRollup | undefined,
): string {
  if (selectedIcbCode && icbRollup) return shortenIcbName(icbRollup.icbName);
  if (selectedCounty) return selectedCounty;
  if (selectedRegion) return selectedRegion;
  if (selectedNation) return NHS_LABEL[selectedNation];
  return ALL_NHS_LABEL;
}

function CompactTrustStats({
  rollup,
  nation,
}: {
  rollup: TerritoryRollup;
  nation: Nation | null;
}) {
  const items = [
    { label: rollupTotalLabel(nation), value: rollup.totalTrusts },
    { label: ROLLUP_STAT_LABEL.allCustomers, value: rollup.allCustomers },
    { label: ROLLUP_STAT_LABEL.adAndMe, value: rollup.adAndMe },
    { label: ROLLUP_STAT_LABEL.itOpsOnly, value: rollup.itOpsOnly },
    {
      label:
        nation && nation !== 'England'
          ? 'Prospects'
          : ROLLUP_STAT_LABEL.whitespace,
      value: rollup.whitespace,
    },
    ...(rollup.lapsed > 0
      ? [{ label: ROLLUP_STAT_LABEL.lapsed, value: rollup.lapsed }]
      : []),
  ];
  return (
    <div className="compact-stats" role="list">
      {items.map((item) => (
        <div key={item.label} className="compact-stat" role="listitem">
          <span className="compact-stat-value">{item.value}</span>
          <span className="compact-stat-label">{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function ExpandableOrgList({
  title,
  trusts,
  totalInScope,
  onSelectTrust,
  emptyLabel,
}: {
  title: string;
  trusts: TrustRecord[];
  /** Total in geographic scope (e.g. 202 England trusts), even when filters reduce the list. */
  totalInScope?: number;
  onSelectTrust: (id: string) => void;
  emptyLabel: string;
}) {
  const scopeTotal = totalInScope ?? trusts.length;
  if (scopeTotal === 0 && trusts.length === 0) return null;

  const countLabel =
    totalInScope != null && totalInScope !== trusts.length
      ? `${trusts.length} / ${totalInScope}`
      : String(scopeTotal);

  return (
    <details className="panel-expandable">
      <summary className="panel-expandable-summary">
        {title}
        <span className="panel-expandable-count">{countLabel}</span>
      </summary>
      <div className="panel-expandable-body">
        <TrustList
          trusts={trusts}
          onSelectTrust={onSelectTrust}
          emptyLabel={emptyLabel}
        />
      </div>
    </details>
  );
}

function TrustList({
  trusts,
  onSelectTrust,
  emptyLabel,
}: {
  trusts: TrustRecord[];
  onSelectTrust: (id: string) => void;
  emptyLabel: string;
}) {
  if (trusts.length === 0) {
    return <p className="hint">{emptyLabel}</p>;
  }
  return (
    <ul className="entity-list">
      {trusts.map((t) => (
        <li key={t.id}>
          <button
            type="button"
            className="entity-row"
            onClick={() => onSelectTrust(t.id)}
          >
            <span className="entity-row-main">
              <span className="entity-row-name">{t.trustName}</span>
              <span className="entity-row-meta">
                {t.trustType || orgSingular(t.nation)}
                {t.county ? ` · ${t.county}` : ''}
              </span>
            </span>
            <span
              className="entity-row-badge"
              style={{
                color: coverageStatusColor(t.coverageStatus),
                borderColor: coverageStatusColor(t.coverageStatus),
              }}
            >
              {shortenCoverageLabel(
                t.coverageStatus === 'Whitespace' && t.nation !== 'England'
                  ? 'Prospect'
                  : t.coverageStatus,
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function NonTrustGroupPanel({
  icbName,
  members,
  onSelectTrust,
}: {
  icbName: string;
  members: TrustRecord[];
  onSelectTrust: (id: string) => void;
}) {
  const integrated = members.length > 1;
  return (
    <div className="non-trust-group-panel">
      <p className="eyebrow">Non-trust customers (NHS England)</p>
      <h3 className="entity-detail-title">{shortenIcbName(icbName)}</h3>
      {integrated && (
        <p className="non-trust-group-intro">
          {members.length} legacy accounts share this map pin — both are now
          integrated under {shortenIcbName(icbName)}. Select one for full
          detail.
        </p>
      )}
      <ul className="entity-list entity-list--compact">
        {members.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              className="entity-row"
              onClick={() => onSelectTrust(m.id)}
            >
              <span className="entity-row-main">
                <span className="entity-row-name">{m.trustName}</span>
                <span className="entity-row-meta">{m.orgType}</span>
              </span>
              <span
                className="entity-row-badge"
                style={{
                  color: coverageStatusColor(m.coverageStatus),
                  borderColor: coverageStatusColor(m.coverageStatus),
                }}
              >
                {shortenCoverageLabel(m.coverageStatus)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EntityDetail({
  trust,
  suggestion,
  snapshotDate,
  snapshotLabel,
}: {
  trust: TrustRecord;
  suggestion?: Suggestion;
  snapshotDate: Date;
  snapshotLabel: string;
}) {
  const nonTrust = isNonTrustOrg(trust);
  const commercial = commercialRows(trust);
  const showExpired = hasExpiredProducts(trust);
  const hasProducts =
    (isCustomer(trust.coverageStatus) || trust.coverageStatus === 'Lapsed') &&
    trust.coverageStatus !== 'Non-trust customer' &&
    (trust.identityProducts.length > 0 || trust.itOpsProducts.length > 0);
  const showSubscription =
    isCustomer(trust.coverageStatus) &&
    (hasProducts ||
      trust.earliestExpiry.trim() ||
      trust.latestExpiry.trim() ||
      commercial.length > 0);

  return (
    <div className="entity-detail">
      <p className="eyebrow">
        {nonTrust
          ? 'Non-trust customer (NHS England)'
          : orgSingular(trust.nation)}
      </p>
      <h3 className="entity-detail-title">{trust.trustName}</h3>
      <div className="entity-detail-chips">
        <span className="detail-chip">{trust.odsCode}</span>
        <span className="detail-chip">{nhsLabel(trust.nation)}</span>
        {(trust.orgType || trust.trustType) && (
          <span className="detail-chip">{trust.orgType || trust.trustType}</span>
        )}
        <span
          className="detail-chip detail-chip--coverage"
          style={{ color: coverageStatusColor(trust.coverageStatus) }}
        >
          {formatCoverageLabel(trust.coverageStatus, trust.nation)}
        </span>
        {showExpired && (
          <span className="detail-chip detail-chip--expired">Expired products</span>
        )}
      </div>
      {suggestion && (
        <div className={`next-action next-action--${suggestionTone(suggestion.priority)}`}>
          <span className="next-action-label">
            Next best action · Rule {suggestion.priority}
          </span>
          <span className="next-action-name">{suggestion.action}</span>
          <span className="next-action-facts">{suggestion.facts}</span>
          <span className="next-action-why">{suggestion.why}</span>
        </div>
      )}
      {trust.nation === 'England' && trust.icbName && (
        <p className="entity-detail-line">
          <span className="meta-label">ICB</span>
          {shortenIcbName(trust.icbName)}
        </p>
      )}
      {trust.region && (
        <p className="entity-detail-line">
          <span className="meta-label">Region</span>
          {trust.region}
          {trust.county ? ` · ${trust.county}` : ''}
        </p>
      )}
      {trust.mappingNote.trim() && (
        <p className="entity-detail-note">{trust.mappingNote}</p>
      )}
      {commercial.length > 0 && (
        <div className="entity-detail-commercial">
          <p className="eyebrow">Commercial</p>
          <dl className="detail-grid">
            {commercial.map((row) => (
              <div className="detail-grid-row" key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {showSubscription && (
        <details className="entity-detail-more">
          <summary>Products &amp; subscription</summary>
          <div className="entity-detail-more-body">
            {trust.identityProducts.length > 0 && (
              <p className="entity-detail-products">
                <span className="meta-label">Identity</span>
                {trust.identityProducts.join(', ')}
              </p>
            )}
            {trust.itOpsProducts.length > 0 && (
              <p className="entity-detail-products">
                <span className="meta-label">IT operations</span>
                {trust.itOpsProducts.join(', ')}
              </p>
            )}
            <p className="entity-detail-line">
              <span className="meta-label">Renewal</span>
              {formatRenewal(
                trust.earliestExpiry,
                trust.latestExpiry,
                trust.identityProducts.length + trust.itOpsProducts.length,
              )}
              {(() => {
                const u = renewalUrgency(
                  trust.earliestExpiry,
                  snapshotDate,
                );
                return u ? (
                  <span className="renewal-soon">
                    {u.label} (from {snapshotLabel})
                  </span>
                ) : null;
              })()}
            </p>
          </div>
        </details>
      )}
      {showExpired && (
        <details className="entity-detail-more entity-detail-more--expired">
          <summary>Expired products</summary>
          <div className="entity-detail-more-body">
            <p className="entity-detail-products">
              {trust.expiredProducts.join(', ')}
            </p>
            {trust.expiredProductDates.trim() && (
              <p className="entity-detail-note entity-detail-note--muted">
                {trust.expiredProductDates}
              </p>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

export function SummaryPanel({
  selection,
  selectedNation,
  selectedRegion,
  selectedCounty,
  selectedIcbCode,
  entityKind,
  scopeRollup,
  icbRollup,
  filteredTrusts,
  filteredNonTrustOrgs,
  whitespaceTrusts,
  trustById,
  trust,
  suggestForTrust,
  snapshotDate,
  snapshotLabel,
  onSelectTrust,
  onClear,
}: SummaryPanelProps) {
  const title = scopeTitle(
    selectedNation,
    selectedRegion,
    selectedCounty,
    selectedIcbCode,
    icbRollup,
  );
  const hasGeoScope = Boolean(
    selectedNation || selectedRegion || selectedCounty || selectedIcbCode,
  );
  const showTrustStats = hasGeoScope;
  const showEnglandExtras = includesEnglandNonTrust(selectedNation);

  const listTrusts = [...filteredTrusts].sort((a, b) =>
    a.trustName.localeCompare(b.trustName),
  );

  const listNonTrust = showEnglandExtras
    ? [...filteredNonTrustOrgs].sort((a, b) =>
        a.trustName.localeCompare(b.trustName),
      )
    : [];

  const listWhitespace = showEnglandExtras
    ? [...whitespaceTrusts].sort((a, b) =>
        a.trustName.localeCompare(b.trustName),
      )
    : [];

  const showBrowseLists =
    hasGeoScope &&
    selection?.kind !== 'trust' &&
    selection?.kind !== 'non_trust_group';

  const groupMembers =
    selection?.kind === 'non_trust_group'
      ? selection.memberIds
          .map((id) => trustById.get(id))
          .filter((t): t is TrustRecord => t !== undefined)
      : [];

  const groupIcbName = groupMembers[0]?.icbName ?? '';

  return (
    <aside className="summary-panel">
      <div className="panel-header">
        <h2>Summary</h2>
        <button type="button" className="linkish" onClick={onClear}>
          Reset
        </button>
      </div>

      <div className="panel-section panel-section-scope">
        <p className="eyebrow">
          {selectedIcbCode
            ? 'ICB'
            : selectedCounty
              ? 'Area'
              : selectedRegion
                ? 'Region'
                : selectedNation
                  ? 'NHS'
                  : ALL_NHS_LABEL}
        </p>
        <h3 className="panel-title panel-title--short">{title}</h3>

        {showTrustStats && (
          <>
            <p className="panel-kicker">
              {panelKicker(selectedNation)}
              {usesTrustTerminology(selectedNation) ? (
                <span className="panel-kicker-meta">
                  {' '}
                  · {scopeRollup.totalTrusts} trusts in this area
                  {includesEnglandNonTrust(selectedNation) &&
                    listNonTrust.length > 0 && (
                      <>
                        {' '}
                        · {scopeRollup.totalTrusts + listNonTrust.length}{' '}
                        organisations
                      </>
                    )}
                </span>
              ) : (
                <span className="panel-kicker-meta">
                  {' '}
                  · {scopeRollup.totalTrusts}{' '}
                  {orgPlural(selectedNation, scopeRollup.totalTrusts)} in this
                  area
                </span>
              )}
            </p>
            <CompactTrustStats rollup={scopeRollup} nation={selectedNation} />
            {showEnglandExtras && listNonTrust.length > 0 && (
              <p className="non-trust-inline-stat">
                <span className="non-trust-inline-value">
                  {listNonTrust.length}
                </span>
                Non-trust customers (NHS England) in this area
              </p>
            )}
            {icbRollup && (
              <p className="scope-footnote">
                Penetration {icbRollup.penetrationPct}% · Identity and IT
                operations{' '}
                {scopeRollup.adAndMe}
              </p>
            )}
          </>
        )}

      </div>

      {selection?.kind === 'non_trust_group' && groupMembers.length > 0 ? (
        <div className="panel-section panel-section-detail animate-in">
          <NonTrustGroupPanel
            icbName={groupIcbName}
            members={groupMembers}
            onSelectTrust={onSelectTrust}
          />
        </div>
      ) : selection?.kind === 'trust' && trust ? (
        <div className="panel-section panel-section-detail animate-in">
          <EntityDetail
            trust={trust}
            suggestion={suggestForTrust(trust)}
            snapshotDate={snapshotDate}
            snapshotLabel={snapshotLabel}
          />
        </div>
      ) : showBrowseLists ? (
        <div className="panel-section panel-section-lists animate-in">
          <ExpandableOrgList
            title={panelListTitle(selectedNation)}
            trusts={listTrusts}
            totalInScope={
              usesTrustTerminology(selectedNation)
                ? scopeRollup.totalTrusts
                : undefined
            }
            onSelectTrust={onSelectTrust}
            emptyLabel={
              usesTrustTerminology(selectedNation)
                ? 'No trusts match filters.'
                : 'No organisations match filters.'
            }
          />
          {showEnglandExtras && (
            <ExpandableOrgList
              title="Non-trust customers (NHS England)"
              trusts={listNonTrust}
              onSelectTrust={onSelectTrust}
              emptyLabel="No non-trust customers match filters."
            />
          )}
          {showEnglandExtras && (
            <ExpandableOrgList
              title={
                usesTrustTerminology(selectedNation)
                  ? 'Not a customer'
                  : 'Prospects'
              }
              trusts={listWhitespace}
              onSelectTrust={onSelectTrust}
              emptyLabel="No non-customer trusts in this area."
            />
          )}
          {listTrusts.length === 0 &&
            listNonTrust.length === 0 &&
            listWhitespace.length === 0 && (
              <p className="panel-hint">
                {entityKind === 'non_trust'
                  ? 'No non-trust customers match the current filters in this area.'
                  : usesTrustTerminology(selectedNation)
                    ? 'No trusts match the current filters in this area.'
                    : 'No organisations match the current filters in this area.'}
              </p>
            )}
        </div>
      ) : (
        <p className="panel-hint">
          {usesTrustTerminology(selectedNation)
            ? 'Choose NHS, region, county, or ICB — or click a pin on the map.'
            : 'Choose NHS, region, or local area — or click a pin on the map.'}
        </p>
      )}
    </aside>
  );
}
