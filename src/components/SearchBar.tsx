import { useEffect, useMemo, useRef, useState } from 'react';
import { nhsLabel, type Nation } from '../lib/nation';
import {
  includesEnglandNonTrust,
  panelListTitle,
  searchPlaceholder,
} from '../lib/orgLabels';
import type { IcbRecord, TrustRecord } from '../types/territory';

export interface SearchBarProps {
  selectedNation: Nation | null;
  trusts: TrustRecord[];
  nonTrustOrgs: TrustRecord[];
  regions: string[];
  counties: string[];
  icbs: IcbRecord[];
  onSelectTrust: (id: string) => void;
  onSelectRegion: (name: string) => void;
  onSelectCounty: (name: string) => void;
  onSelectIcb: (icbCode: string) => void;
}

type SearchHit =
  | { kind: 'trust'; id: string; name: string; sub: string }
  | { kind: 'region'; name: string; sub: string }
  | { kind: 'county'; name: string; sub: string }
  | { kind: 'icb'; icbCode: string; name: string; sub: string };

const MAX_PER_GROUP = 6;

function norm(s: string): string {
  return s.toLowerCase().trim();
}

function matches(haystack: string, needle: string): boolean {
  return norm(haystack).includes(needle);
}

export function SearchBar({
  selectedNation,
  trusts,
  nonTrustOrgs,
  regions,
  counties,
  icbs,
  onSelectTrust,
  onSelectRegion,
  onSelectCounty,
  onSelectIcb,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
      if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const { trustHits, nonTrustHits, regionHits, countyHits, icbHits, flat } =
    useMemo(() => {
    const q = norm(query);
    if (!q) {
      return {
        trustHits: [] as SearchHit[],
        nonTrustHits: [] as SearchHit[],
        regionHits: [] as SearchHit[],
        countyHits: [] as SearchHit[],
        icbHits: [] as SearchHit[],
        flat: [] as SearchHit[],
      };
    }
    const tHits: SearchHit[] = trusts
      .filter(
        (t) =>
          matches(t.trustName, q) ||
          matches(t.odsCode, q) ||
          matches(t.postcode, q) ||
          matches(t.county, q) ||
          matches(t.icbName, q),
      )
      .slice(0, MAX_PER_GROUP)
      .map((t) => ({
        kind: 'trust' as const,
        id: t.id,
        name: t.trustName,
        sub: [
          nhsLabel(t.nation),
          t.county,
          t.icbName ? t.icbName.replace(/^NHS /i, '') : '',
        ]
          .filter(Boolean)
          .join(' · '),
      }));
    const ntHits: SearchHit[] = nonTrustOrgs
      .filter(
        (t) =>
          matches(t.trustName, q) ||
          matches(t.odsCode, q) ||
          matches(t.icbName, q) ||
          matches(t.orgType, q),
      )
      .slice(0, MAX_PER_GROUP)
      .map((t) => ({
        kind: 'trust' as const,
        id: t.id,
        name: t.trustName,
        sub: `${t.orgType} · ${t.icbName.replace(/^NHS /i, '')}`,
      }));
    const rHits: SearchHit[] = regions
      .filter((r) => matches(r, q))
      .slice(0, MAX_PER_GROUP)
      .map((r) => ({
        kind: 'region' as const,
        name: r,
        sub: 'NHS region',
      }));
    const cHits: SearchHit[] = counties
      .filter((c) => matches(c, q))
      .slice(0, MAX_PER_GROUP)
      .map((c) => ({
        kind: 'county' as const,
        name: c,
        sub: 'Ceremonial county',
      }));
    const iHits: SearchHit[] = icbs
      .filter((i) => matches(i.icbName, q) || matches(i.icbCode, q))
      .slice(0, MAX_PER_GROUP)
      .map((i) => ({
        kind: 'icb' as const,
        icbCode: i.icbCode,
        name: i.icbName,
        sub: `ICB · ${i.region}`,
      }));
    return {
      trustHits: tHits,
      nonTrustHits: ntHits,
      regionHits: rHits,
      countyHits: cHits,
      icbHits: iHits,
      flat: [...tHits, ...ntHits, ...iHits, ...rHits, ...cHits],
    };
  }, [query, trusts, nonTrustOrgs, regions, counties, icbs]);

  const listActiveIdx = flat.length > 0 ? activeIdx % flat.length : 0;

  function commit(hit: SearchHit) {
    setQuery('');
    setActiveIdx(0);
    setOpen(false);
    if (hit.kind === 'trust') onSelectTrust(hit.id);
    else if (hit.kind === 'region') onSelectRegion(hit.name);
    else if (hit.kind === 'county') onSelectCounty(hit.name);
    else onSelectIcb(hit.icbCode);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || flat.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % flat.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + flat.length) % flat.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const hit = flat[listActiveIdx];
      if (hit) commit(hit);
    }
  }

  function renderGroup(label: string, hits: SearchHit[], offset: number) {
    if (hits.length === 0) return null;
    return (
      <div className="search-group">
        <p className="search-group-label">{label}</p>
        <ul>
          {hits.map((h, i) => {
            const idx = offset + i;
            const active = idx === listActiveIdx;
            const key =
              h.kind === 'trust'
                ? h.id
                : h.kind === 'icb'
                  ? h.icbCode
                  : h.name;
            return (
              <li key={`${h.kind}-${key}`}>
                <button
                  type="button"
                  className={`search-hit${active ? ' active' : ''}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => commit(h)}
                >
                  <span className="search-hit-name">{h.name}</span>
                  {h.sub && <span className="search-hit-sub">{h.sub}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const hasHits = flat.length > 0;
  const nonTrustOffset = trustHits.length;
  const icbOffset = nonTrustOffset + nonTrustHits.length;
  const regionOffset = icbOffset + icbHits.length;
  const countyOffset = regionOffset + regionHits.length;

  return (
    <div className="search-bar" ref={containerRef}>
      <span className="search-icon" aria-hidden="true">
        ⌕
      </span>
      <input
        ref={inputRef}
        type="search"
        value={query}
        placeholder={searchPlaceholder(selectedNation)}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActiveIdx(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        aria-label="Search organisations, regions, and areas"
        autoComplete="off"
      />
      {open && query && (
        <div className="search-popover" role="listbox">
          {hasHits ? (
            <>
              {renderGroup(panelListTitle(selectedNation), trustHits, 0)}
              {includesEnglandNonTrust(selectedNation) &&
                renderGroup(
                  'Other customers (ICBs, legacy)',
                  nonTrustHits,
                  nonTrustOffset,
                )}
              {icbHits.length > 0 &&
                renderGroup('ICBs', icbHits, icbOffset)}
              {renderGroup('Regions', regionHits, regionOffset)}
              {renderGroup(
                selectedNation === 'England' ? 'Counties' : 'Areas',
                countyHits,
                countyOffset,
              )}
            </>
          ) : (
            <p className="search-empty">No matches for “{query}”</p>
          )}
        </div>
      )}
    </div>
  );
}
