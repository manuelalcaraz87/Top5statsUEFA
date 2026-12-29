import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { CARD_HEIGHT, CARD_WIDTH, MatchCard } from './MatchCard';
import { MatchPanel } from './MatchPanel';
import { LiveStrip } from './LiveStrip';
import { useMatches } from '../hooks/useMatches';
import { useClubStrengths } from '../hooks/useClubStrengths';
import type { NormalizedMatch } from '../services/footballDataService';
import { tRich } from '../text/rich';
import { t } from '../text/text.mjs';

// The matches, on the home page and every league page. Real football-data.org matches only. One row that scrolls sideways,
// matches grouped by league (each group with its name and matchday), the league with a live match first. On the home page a
// pill per league filters to that league; arrows scroll the row. Same neutral colours for every league.
//
// Order on the page: from 700 px up (768 on the home page) the matches sit above the ranking. On a phone the ranking comes first, with a slim live
// strip above it and the matches below: the order of the elements themselves changes, not just how they look.

// Competitions are told apart by league code. A competition that is not one of ours is told apart by the name its source sends.
const LEAGUE_ORDER = ['la-liga', 'epl', 'serie-a', 'bundesliga', 'ligue-1', 'ucl'];
const groupOf = (m: NormalizedMatch) => m.leagueId || m.leagueName;
const groupName = (group: string) => (LEAGUE_ORDER.includes(group) ? t(`leagues.${group}.name`) : group);
const ALL = 'all';
const PHONE_BELOW = 700;
const ARROW = 't5-btn t5-btn-icon';

const kickoff = (m: NormalizedMatch) => new Date(m.utcDate).getTime();

/**
 * The day a card shows, as a sortable number: the visitor's own day for a timed
 * match, the provider's date for one whose time is to be confirmed.
 */
function shownDay(m: NormalizedMatch): number {
  const d = new Date(m.utcDate);
  return m.timeTbc
    ? d.getUTCFullYear() * 10000 + d.getUTCMonth() * 100 + d.getUTCDate()
    : d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate();
}

/** By day; on the same day timed matches by kick-off, then those with the time to be confirmed. */
const byDayThenTime = (a: NormalizedMatch, b: NormalizedMatch) =>
  shownDay(a) - shownDay(b) || Number(a.timeTbc) - Number(b.timeTbc) || kickoff(a) - kickoff(b);

/** Matches in play first, then upcoming by day and kick-off time, then finished with the most recent first. */
function sortMatches(all: NormalizedMatch[]): NormalizedMatch[] {
  const live = all.filter(m => m.status === 'live').sort((a, b) => kickoff(a) - kickoff(b));
  const upcoming = all.filter(m => m.status === 'upcoming').sort(byDayThenTime);
  const finished = all.filter(m => m.status === 'finished').sort((a, b) => kickoff(b) - kickoff(a));
  return [...live, ...upcoming, ...finished];
}

/** True on screens at least as wide as `minWidth`. */
function useWideScreen(minWidth: number): boolean {
  const query = `(min-width: ${minWidth}px)`;
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setWide(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return wide;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The sideways row: whether either end is reached, arrow paging, and mouse-wheel scrolling while the pointer is over it. */
function useRow(content: string) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ atStart: true, atEnd: true });

  const measure = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    const atStart = el.scrollLeft <= 1;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    setEnds(e => (e.atStart === atStart && e.atEnd === atEnd ? e : { atStart, atEnd }));
  }, []);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // Mouse wheel (up and down) scrolls the row sideways while hovering, but once an end is reached the page scrolls normally again.
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // trackpads already scroll sideways
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) return;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return;
      e.preventDefault();
      el.scrollBy({ left: e.deltaY, behavior: 'auto' });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => { observer.disconnect(); el.removeEventListener('wheel', onWheel); };
  }, [measure, content]);

  const page = (direction: -1 | 1) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: direction * Math.max(232, el.clientWidth - 80), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return { rowRef, ...ends, measure, page };
}

interface MatchesSectionProps {
  /**
   * On a league or Champions League page: show only this competition
   * (e.g. "epl" or "ucl"). Left out on the home page, which shows them all.
   */
  onlyLeagueId?: string;
  /** Screens narrower than this get the phone order. The home page counts a phone as under 768 px. */
  phoneBelow?: number;
  /** The page's ranking: under the matches on a wide screen, above them on a phone. */
  children: ReactNode;
}

export function MatchesSection({ onlyLeagueId, phoneBelow = PHONE_BELOW, children }: MatchesSectionProps) {
  const { allMatches, loading, waking, error, refresh } = useMatches(onlyLeagueId);
  const wide = useWideScreen(phoneBelow);
  const sectionRef = useRef<HTMLElement>(null);
  const [chosen, setChosen] = useState(ALL);

  // Never fall back to other competitions: a league page shows only its own.
  const matches = sortMatches(allMatches.filter(m => !onlyLeagueId || m.leagueId === onlyLeagueId));
  const byLeague = matches.reduce<Record<string, NormalizedMatch[]>>((acc, m) => {
    (acc[groupOf(m)] ??= []).push(m);
    return acc;
  }, {});
  const present = Object.keys(byLeague);
  // In the order of the menu; the groups put a league with a live match first.
  const all = [...LEAGUE_ORDER, ...present.filter(l => !LEAGUE_ORDER.includes(l))];
  const isLive = (group: string) => Boolean(byLeague[group]?.some(m => m.status === 'live'));
  const ordered = [...all].sort((a, b) => Number(isLive(b)) - Number(isLive(a)));
  const hasData = present.length > 0;
  const status = hasData ? 'ready' : loading ? 'loading' : error ? 'error' : 'ready';
  // A league with no matches gets no pill. While the matches load, every league has one.
  const pills = status === 'loading' ? all : all.filter(g => byLeague[g]);
  // A chosen league that no longer has matches goes back to all of them.
  const filter = onlyLeagueId ?? (byLeague[chosen] ? chosen : ALL);
  // '' is a box with no league's name: no matches (or no data) in any competition.
  const groups = filter !== ALL ? [filter] : hasData ? ordered.filter(g => byLeague[g]) : loading ? ordered : [''];

  const emptyText = status === 'loading'
    ? (waking ? t('matchStrip.waking') : t('common.loading'))
    : status === 'error' ? t('common.noCurrentData')
    : onlyLeagueId ? t('matchStrip.noMatchesSoon') : t('matchStrip.noMatches');

  const strengths = useClubStrengths(matches);
  const row = useRow(`${filter}|${matches.length}|${wide}`);
  useEffect(() => { if (row.rowRef.current) row.rowRef.current.scrollLeft = 0; }, [filter, onlyLeagueId, row.rowRef]);
  useEffect(() => { setChosen(ALL); }, [onlyLeagueId]);

  // The match whose panel is open. The panel shows the card's current data
  // (live minute, score) and keeps the last copy if the card drops out of the list.
  const [openMatch, setOpenMatch] = useState<NormalizedMatch | null>(null);
  const panelMatch = openMatch ? (allMatches.find(m => m.id === openMatch.id) ?? openMatch) : null;
  const hasLive = matches.some(m => m.status === 'live');

  const goToMatches = () => {
    const section = sectionRef.current;
    section?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    section?.focus({ preventScroll: true });
  };

  const pill = (group: string) => {
    const league = groupName(group);
    const count = byLeague[group]?.length ?? 0;
    const state = count > 0 ? 'count' : 'loading';
    return (
      <button
        key={group}
        type="button"
        aria-pressed={filter === group}
        aria-label={t(`matchStrip.chipLabel.${state}`, { league, count })}
        onClick={() => setChosen(group)}
        className="t5-pill"
      >
        {/* The number's place is the same width in every state, so the pills never re-wrap while loading. */}
        <span>{tRich('matchStrip.chip.count', { league, count: <span className="inline-block min-w-[1.25rem] tabular-nums">{state === 'count' ? count : '…'}</span> })}</span>
      </button>
    );
  };

  const section = (
    <section key="matches" id="matches" ref={sectionRef} tabIndex={-1} className="t5-wrap scroll-mt-2 pt-4" aria-label={t('matchStrip.ariaLabel')}>
      <div data-match-bar className="flex flex-wrap items-center gap-2">
        <h2 className="text-display t5-h2 text-[#f1f5f9]">{t('matchStrip.heading')}</h2>
        {/* Its room is held while nothing is live, so the line never re-wraps when a match starts. */}
        <span className={`mr-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-red-400 ${hasLive ? '' : 'invisible'}`} aria-hidden={hasLive ? undefined : true}>
          <span className="h-2 w-2 animate-pulse rounded-full motion-reduce:animate-none bg-[#ff6b6b]" />
          {t('matchStrip.live')}
        </span>
        <p className="flex-[1_1_150px] text-[13px] text-[#a9b5c6]">{t('matchStrip.legend')}</p>
        <span className="ml-auto flex gap-2">
          <button type="button" onClick={() => row.page(-1)} disabled={row.atStart} className={ARROW} aria-label={t('matchStrip.previousMatches')}>
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => row.page(1)} disabled={row.atEnd} className={ARROW} aria-label={t('matchStrip.nextMatches')}>
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={refresh} className={ARROW} title={t('matchStrip.refresh')} aria-label={t('matchStrip.refreshLabel')}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </span>
      </div>

      {/* The pills have one line of their own that scrolls sideways: it is the same height however many there are. */}
      {!onlyLeagueId && (
        <div role="group" aria-label={t('matchStrip.filter')} className="t5-scroll -mx-1 mt-1 flex gap-2 p-1 [&>button]:shrink-0">
          <button type="button" aria-pressed={filter === ALL} onClick={() => setChosen(ALL)} className="t5-pill">{t('matchStrip.allLeagues')}</button>
          {pills.map(pill)}
        </div>
      )}

      <div ref={row.rowRef} onScroll={row.measure} tabIndex={0} data-match-row aria-label={t('matchStrip.cardsSideways')} className="t5-scroll t5-focus-in flex gap-[30px] pb-4 pt-3 overscroll-x-contain">
        {groups.map((group, i) => {
          const list = byLeague[group] ?? [];
          const league = group ? groupName(group) : '';
          return (
            <div key={group || 'none'} data-group={group} role="group" aria-label={group ? t('matchStrip.groupLabel', { league }) : t('matchStrip.ariaLabel')} className={list.length === 0 && groups.length === 1 ? 'min-w-0 flex-1' : 'flex-none'}>
              <h3 className="sticky left-0 mb-2.5 flex min-h-[22px] w-max max-w-full items-baseline gap-1.5 text-[15px] font-semibold leading-[22px] text-[#f1f5f9]">
                {league}
                {list[0]?.matchday != null && <span className="font-normal text-[#a9b5c6]">{t('matchStrip.matchday', { matchday: list[0].matchday })}</span>}
              </h3>
              {list.length === 0 ? (
                <div className={`t5-tile flex items-center p-3 ${CARD_HEIGHT} ${groups.length === 1 ? '' : CARD_WIDTH}`}>
                  <p className="text-sm text-[#94a3b8]" role={status === 'loading' && waking && i === 0 ? 'status' : undefined}>{emptyText}</p>
                </div>
              ) : (
                <div className="flex gap-3">
                  {list.map(match => (
                    <div key={match.id} className={`flex-none ${CARD_WIDTH}`}>
                      <MatchCard match={match} homeStrength={strengths[match.id]?.home} awayStrength={strengths[match.id]?.away} onOpen={setOpenMatch} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {panelMatch && (
        <MatchPanel
          match={panelMatch}
          homeStrength={strengths[panelMatch.id]?.home}
          awayStrength={strengths[panelMatch.id]?.away}
          onClose={() => setOpenMatch(null)}
        />
      )}
    </section>
  );

  const ranking = <div key="ranking">{children}</div>;
  // Keyed, so changing the order (a phone turned, a window resized) moves the elements and keeps what they hold.
  return (
    <>
      {wide
        ? [section, ranking]
        : [<LiveStrip key="strip" matches={matches} emptyText={emptyText} announce={false} onGo={goToMatches} />, ranking, section]}
    </>
  );
}
