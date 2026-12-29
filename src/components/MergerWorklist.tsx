import type { MergerGroupView } from '../data/mergerData';
import type { MergerUrgency, TrustRecord } from '../types/territory';
import {
  MERGER_LEGEND,
  MERGER_SIGNAL_LABELS,
  MERGER_URGENCIES,
  plainStatus,
  urgencyColor,
  urgencyLabel,
  urgencyMeaning,
} from '../lib/merger';
import { coverageStatusLabel, isCustomer, coverageStatusColor } from '../lib/coverage';
import { mergerStageKey, suggest, suggestionTone } from '../lib/suggest';

interface MergerWorklistProps {
  groups: MergerGroupView[];
  mergerFilter: MergerUrgency[];
  focusedGroup: string | null;
  trustById: Map<string, TrustRecord>;
  generatedAt: string | null;
  onToggleFilter: (u: MergerUrgency) => void;
  onClearFilter: () => void;
  onFocusGroup: (name: string | null) => void;
  onSelectTrust: (id: string) => void;
}

function formatStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Short class suffix for a signal value chip. */
function signalTone(value: string): string {
  const v = value.trim().toLowerCase();
  if (v === 'yes') return 'yes';
  if (v === 'partial') return 'partial';
  return 'no';
}

export function MergerWorklist({
  groups,
  mergerFilter,
  focusedGroup,
  trustById,
  generatedAt,
  onToggleFilter,
  onClearFilter,
  onFocusGroup,
  onSelectTrust,
}: MergerWorklistProps) {
  const isActive = (u: MergerUrgency) => mergerFilter.includes(u);
  const allShown = mergerFilter.length === MERGER_URGENCIES.length;

  const counts: Record<MergerUrgency, number> = { active: 0, complete: 0, onhold: 0 };
  for (const g of groups) counts[g.urgency] += g.members.length;

  const visible = groups.filter((g) => mergerFilter.includes(g.urgency));

  return (
    <div className="merger-worklist">
      <div className="merger-worklist-sticky">
        <div className="merger-worklist-head">
          <h2 className="merger-worklist-title">Merger worklist</h2>
          <span className="merger-worklist-sub">
            {visible.length} group{visible.length === 1 ? '' : 's'} · most active first
          </span>
        </div>

        {/* Filter by stage — each chip is an on/off toggle */}
        <div className="merger-controls">
        <p className="merger-filter-hint">Show stages (tap to hide):</p>
        <div className="merger-filter-row">
          {MERGER_LEGEND.map((item) => (
            <button
              key={item.urgency}
              type="button"
              className={`merger-filter-chip${isActive(item.urgency) ? ' is-on' : ''}`}
              aria-pressed={mergerFilter.includes(item.urgency)}
              onClick={() => onToggleFilter(item.urgency)}
              title={`${item.label} — ${item.meaning}`}
            >
              <span
                className="map-legend-swatch"
                style={{ backgroundColor: item.color }}
                aria-hidden
              />
              <span className="map-legend-label">{item.label}</span>
              <span className="merger-filter-meaning">{item.meaning}</span>
              <span className="merger-filter-count">{counts[item.urgency]}</span>
            </button>
          ))}
        </div>

        <div className="merger-controls-foot">
          <span className="merger-stamp">
            {generatedAt
              ? `Updated ${formatStamp(generatedAt)}`
              : 'No merger data loaded'}
          </span>
          <span className="merger-controls-actions">
            {!allShown && (
              <button type="button" className="merger-filter-clear" onClick={onClearFilter}>
                Show all
              </button>
            )}
          </span>
        </div>
        </div>
      </div>

      {visible.length === 0 && (
        <p className="merger-worklist-empty">No merger groups match the current filter.</p>
      )}

      <ul className="merger-worklist-list">
        {visible.map((g) => {
          const color = urgencyColor(g.urgency);
          const focused = focusedGroup === g.name;
          const stageKey = mergerStageKey(g.urgency);
          const members = g.members.map((m) => {
            const trust = trustById.get(m.id);
            return { ...m, trust, suggestion: trust ? suggest(trust, stageKey) : null };
          });
          const customers = members.filter((m) => m.trust && isCustomer(m.trust.coverageStatus)).length;

          return (
            <li key={g.name} className={`merger-card${focused ? ' is-focused' : ''}`}>
              <button
                type="button"
                className="merger-card-head"
                onClick={() => onFocusGroup(focused ? null : g.name)}
                aria-expanded={focused}
              >
                <span
                  className="merger-card-badge"
                  style={{ backgroundColor: color }}
                  title={urgencyMeaning(g.urgency)}
                >
                  {urgencyLabel(g.urgency)}
                </span>
                <span className="merger-card-name">{g.name}</span>
                <span className="merger-card-score">
                  {g.score}
                  <span className="merger-card-score-max">/{g.maxScore}</span>
                </span>
              </button>

              <div className="merger-card-meta">
                {g.status && <span className="merger-card-status">{plainStatus(g.status)}</span>}
                <span>{members.length} trusts</span>
                <span aria-hidden>·</span>
                <span className={customers > 0 ? 'merger-card-cust' : 'merger-card-white'}>
                  {customers > 0
                    ? `${customers}/${members.length} customers`
                    : 'no customers yet'}
                </span>
              </div>

              {focused && (
                <div className="merger-card-body">
                  {g.groupCEO && (
                    <p className="merger-card-ceo">
                      <strong>Group CEO:</strong> {g.groupCEO}
                    </p>
                  )}

                  <div className="merger-signals">
                    {MERGER_SIGNAL_LABELS.map(({ key, label }) => (
                      <div key={key} className="merger-signal">
                        <span className="merger-signal-label">{label}</span>
                        <span className={`merger-signal-val is-${signalTone(g.signals[key])}`}>
                          {g.signals[key] || '—'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <ul className="merger-members">
                    {members.map((m) => {
                      const status = m.trust?.coverageStatus;
                      return (
                        <li key={m.id}>
                          <button
                            type="button"
                            className="merger-member"
                            onClick={() => onSelectTrust(m.id)}
                            title={
                              m.suggestion
                                ? `Rule ${m.suggestion.priority}: ${m.suggestion.facts}. ${m.suggestion.why}`
                                : undefined
                            }
                          >
                            <span
                              className="merger-member-dot"
                              style={{
                                backgroundColor: status ? coverageStatusColor(status) : '#cbd5e1',
                              }}
                              aria-hidden
                            />
                            <span className="merger-member-name">
                              {m.trustName}
                              {status && (
                                <span className="merger-member-cov">
                                  {coverageStatusLabel(status)}
                                </span>
                              )}
                            </span>
                            {m.suggestion && (
                              <span
                                className={`merger-action merger-action--${suggestionTone(m.suggestion.priority)}`}
                              >
                                {m.suggestion.action}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
