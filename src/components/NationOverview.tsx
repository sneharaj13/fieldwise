import type { NationOverviewStat } from '../lib/nationStats';

export interface NationOverviewProps {
  stats: NationOverviewStat[];
}

/**
 * Compact penetration strip — one chip per nation. Replaces the tall stacked
 * cards so the map and filters stay above the fold. The full breakdown
 * (organisations / trusts / non-trust) is available in the sidebar on select.
 */
export function NationOverview({ stats }: NationOverviewProps) {
  return (
    <div className="nation-strip" role="region" aria-label="Coverage by NHS">
      {stats.map((s) => {
        const total = s.totalTrusts;
        const customers = s.trustCustomers;
        const whitespace = total - customers;
        const isEngland = s.nation === 'England';
        return (
          <div key={s.nation} className="nation-strip-item">
            <div className="nation-strip-head">
              <span className="nation-strip-name">{s.label}</span>
              <span className="nation-strip-pct">{s.trustPenetrationPct}%</span>
            </div>
            <span className="nation-strip-bar" aria-hidden="true">
              <span
                className="nation-strip-bar-fill"
                style={{ width: `${s.trustPenetrationPct}%` }}
              />
            </span>
            <span className="nation-strip-meta">
              {customers} customers · {whitespace}{' '}
              {isEngland ? 'whitespace' : 'prospects'} · {total}{' '}
              {isEngland ? 'trusts' : 'orgs'}
              {isEngland && s.nonTrustCustomers > 0
                ? ` · +${s.nonTrustCustomers} non-trust`
                : ''}
            </span>
          </div>
        );
      })}
    </div>
  );
}
