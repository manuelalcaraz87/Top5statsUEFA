import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { MatchCard } from './MatchCard';
import { MatchPanel } from './MatchPanel';
import { LeagueBadge } from './LeagueBadge';
import { useMatches } from '../hooks/useMatches';
import { useClubStrengths } from '../hooks/useClubStrengths';
import type { NormalizedMatch } from '../services/footballDataService';
import { t } from '../text/text.mjs';

// Match strip shown at the top of every page. Real football-data.org matches
// only. Home page: one group per competition in a row that scrolls sideways,
// each group paging through its own matches 3 at a time (1 on a phone), with a
// row of chips above that jump to a group. League pages: a plain wrapping grid.
// Same neutral colours for every league.

// Competitions are told apart by league code. A competition that is not one of ours is told apart by the name its source sends.
const LEAGUE_ORDER = ['la-liga', 'epl', 'serie-a', 'bundesliga', 'ligue-1', 'ucl'];
const groupOf = (m: NormalizedMatch) => m.leagueId || m.leagueName;
const groupName = (group: string) => (LEAGUE_ORDER.includes(group) ? t(`leagues.${group}.name`) : group);
const CARD_GAP_PX = 8;
// The room a row of match cards takes once it has them: one card is 134 px tall at every width and in both languages. Every state
// that stands in for the cards (loading, waking up, no matches, no data) is given this height, so the page below the strip does
// not move when the matches arrive.
const CARD_SLOT = 'min-h-[134px]';
const EMPTY_BOX = `rounded-lg border border-gray-800 bg-[#1a1a1a] p-3 ${CARD_SLOT}`;
const BUTTON_CLASS = 'rounded-lg bg-[#2a2a2a] p-2 text-gray-300 transition-colors hover:bg-[#333333] hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-[#2a2a2a] disabled:hover:text-gray-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400';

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

/** True on screens at least as wide as `minWidth` (Tailwind's "sm" is 640). */
function useWideScreen(minWidth = 640): boolean {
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

type Strengths = ReturnType<typeof useClubStrengths>;

/** One competition on the home page: header with arrows, then its cards, paged. */
function CompetitionGroup({ group, matches, strengths, perPage, status, waking, announces, onOpen }: {
  /** League code, or the source's own name for a competition that is not one of ours. */
  group: string;
  /** loading: its request has not answered yet; error: it failed with nothing to show. */
  status: 'loading' | 'error' | 'ready';
  /** The live data is slow to answer (the server is waking up): said inside the group's own box. */
  waking: boolean;
  /** The one group (the first) whose "waking up" words are read out; the other five say the same and stay silent. The plain "Loading…" of the strip is not read out: the page's own loading box says it once. */
  announces: boolean;
  matches: NormalizedMatch[];
  strengths: Strengths;
  perPage: number;
  onOpen: (match: NormalizedMatch) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [first, setFirst] = useState(0); // index of the first card in view
  const total = matches.length;
  const leagueName = groupName(group);

  const updatePosition = useCallback(() => {
    const el = scrollerRef.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    setFirst(Math.max(0, Math.min(total - 1, Math.round(el.scrollLeft / (card.offsetWidth + CARD_GAP_PX)))));
  }, [total]);

  useEffect(() => { updatePosition(); }, [updatePosition, perPage]);

  const page = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    el.scrollBy({
      left: direction * perPage * (card.offsetWidth + CARD_GAP_PX),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  const last = Math.min(first + perPage, total);
  const position = total === 0 ? '' : last === first + 1
    ? t('matchStrip.position', { first: first + 1, total })
    : t('matchStrip.positionRange', { first: first + 1, last, total });
  const atStart = first <= 0;
  const atEnd = last >= total;

  return (
    <div
      data-group={group}
      role="group"
      aria-label={t('matchStrip.groupLabel', { league: leagueName })}
      className="w-[min(320px,calc(100vw-2rem))] flex-shrink-0 snap-start scroll-mx-4 sm:w-[544px] sm:scroll-mx-0"
    >
      {/* 30 px is the height the header has once the arrows are there (the arrow buttons), so it never grows. */}
      <div className="mb-2 flex min-h-[30px] items-center gap-2">
        <LeagueBadge league={group} size={22} />
        <h3 className="text-display min-w-0 truncate text-xs text-gray-200">{leagueName}</h3>
        {matches[0]?.matchday != null && (
          <span className="hidden whitespace-nowrap text-[10px] text-[#94a3b8] sm:inline">{t('matchStrip.matchday', { matchday: matches[0].matchday })}</span>
        )}
        {total > 0 && (
          <div className="ml-auto flex flex-shrink-0 items-center gap-1.5">
            <span className="text-[11px] tabular-nums text-gray-400" aria-live="polite">{position}</span>
            <button type="button" onClick={() => page(-1)} disabled={atStart} className={BUTTON_CLASS}
              aria-label={t('matchStrip.previousInGroup', { count: perPage, league: leagueName })}>
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => page(1)} disabled={atEnd} className={BUTTON_CLASS}
              aria-label={t('matchStrip.nextInGroup', { count: perPage, league: leagueName })}>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {total === 0 ? (
        <div className={EMPTY_BOX}>
          <p className="text-sm text-[#94a3b8]" role={status === 'loading' && waking && announces ? 'status' : undefined}>
            {status === 'loading' ? (waking ? t('matchStrip.waking') : t('common.loading')) : status === 'error' ? t('common.noCurrentData') : t('matchStrip.noMatches')}
          </p>
        </div>
      ) : (
        <div
          ref={scrollerRef}
          onScroll={updatePosition}
          tabIndex={0}
          aria-label={t('matchStrip.leagueCardsSideways', { league: leagueName })}
          className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain scrollbar-hide focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {matches.map(match => (
            <div key={match.id} className="w-full flex-shrink-0 snap-start sm:w-[calc((100%-1rem)/3)]">
              <MatchCard match={match} homeStrength={strengths[match.id]?.home} awayStrength={strengths[match.id]?.away} onOpen={onOpen} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Paging state for one sideways row of cards (league and Champions League pages):
 * which cards are in view, whether either end is reached, arrow paging, and
 * mouse-wheel scrolling while the pointer is over the row.
 */
function useCardRow(total: number, resetKey: string | undefined) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ first: 0, last: 0, atStart: true, atEnd: true });

  const measure = useCallback(() => {
    const el = rowRef.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card || total === 0) { setView({ first: 0, last: 0, atStart: true, atEnd: true }); return; }
    const step = card.offsetWidth + CARD_GAP_PX;
    const first = Math.max(0, Math.min(total - 1, Math.round(el.scrollLeft / step)));
    const visible = Math.max(1, Math.floor((el.clientWidth + CARD_GAP_PX + 1) / step));
    const atStart = el.scrollLeft <= 1;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    setView({ first, last: atEnd ? total : Math.min(total, first + visible), atStart, atEnd });
  }, [total]);

  // Start at the first card whenever the page (competition) changes.
  useEffect(() => { if (rowRef.current) rowRef.current.scrollLeft = 0; }, [resetKey]);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) { measure(); return; }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // Mouse wheel (up and down) scrolls the row sideways while hovering, but
    // once an end is reached the page scrolls normally again.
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
  }, [measure, total]);

  const page = (direction: -1 | 1) => {
    const el = rowRef.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const step = card.offsetWidth + CARD_GAP_PX;
    const visible = Math.max(1, Math.floor((el.clientWidth + CARD_GAP_PX + 1) / step));
    el.scrollBy({ left: direction * visible * step, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return { rowRef, ...view, measure, page };
}

interface MatchesSectionProps {
  /**
   * On a league or Champions League page: show only this competition
   * (e.g. "epl" or "ucl"). Left out on the home page, which shows them all.
   */
  onlyLeagueId?: string;
}

export function MatchesSection({ onlyLeagueId }: MatchesSectionProps) {
  const { allMatches, loading, waking, error, refresh } = useMatches(onlyLeagueId);
  const stripRef = useRef<HTMLDivElement>(null);
  const perPage = useWideScreen() ? 3 : 1;
  const row = useCardRow(onlyLeagueId ? allMatches.filter(m => m.leagueId === onlyLeagueId).length : 0, onlyLeagueId);

  // Never fall back to other competitions: a league page shows only its own.
  const matches = sortMatches(allMatches.filter(m => !onlyLeagueId || m.leagueId === onlyLeagueId));
  const byLeague = matches.reduce<Record<string, NormalizedMatch[]>>((acc, m) => {
    (acc[groupOf(m)] ??= []).push(m);
    return acc;
  }, {});

  const leagues = [
    ...LEAGUE_ORDER.filter(l => byLeague[l]),
    ...Object.keys(byLeague).filter(l => !LEAGUE_ORDER.includes(l)),
  ];
  // Home page: every competition gets a group and a chip, even with no matches.
  const groups = [...LEAGUE_ORDER, ...leagues.filter(l => !LEAGUE_ORDER.includes(l))];

  const strengths = useClubStrengths(matches);

  // The match whose panel is open. The panel shows the card's current data
  // (live minute, score) and keeps the last copy if the card drops out of the list.
  const [openMatch, setOpenMatch] = useState<NormalizedMatch | null>(null);
  const panelMatch = openMatch ? (allMatches.find(m => m.id === openMatch.id) ?? openMatch) : null;
  const hasLive = matches.some(m => m.status === 'live');

  const jumpTo = (name: string) => {
    const group = Array.from(stripRef.current?.children ?? [])
      .find(el => (el as HTMLElement).dataset.group === name);
    group?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', inline: 'start', block: 'nearest' });
  };

  // The home page keeps its chips and groups on screen at all times; each group
  // shows its own loading / no-data state. Only a league page uses this block.
  const groupStatus = leagues.length > 0 ? 'ready' : loading ? 'loading' : error ? 'error' : 'ready';

  // A league page with no cards says why in a box as tall as the cards, with the same 4 px under it as the row of cards has.
  let empty: ReactNode = null;
  if (onlyLeagueId && leagues.length === 0) {
    const [text, italic] = loading ? [waking ? t('matchStrip.waking') : t('common.loading'), true] : error ? [t('common.noCurrentData'), false] : [t('matchStrip.noMatchesSoon'), false];
    empty = (
      <div className="pb-1">
        <div className={EMPTY_BOX}>
          <p className={`text-sm text-[#94a3b8] ${italic ? 'italic' : ''}`} role={loading && waking ? 'status' : undefined}>{text}</p>
        </div>
      </div>
    );
  }
  const showHome = !onlyLeagueId;

  return (
    <section className="border-b border-gray-800 bg-[#141414]" aria-label={t('matchStrip.ariaLabel')}>
      <div className="mx-auto max-w-[1800px] px-4 py-3 sm:px-6 lg:px-8">
        {/* Header and legend */}
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-display text-sm text-white">{t('matchStrip.heading')}</h2>
              {hasLive && (
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-red-400">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full motion-reduce:animate-none bg-red-500" />
                  {t('matchStrip.live')}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-[#94a3b8]">{t('matchStrip.legend')}</p>
          </div>
          <div className="flex flex-shrink-0 items-center gap-1.5">
            {/* On a league page with no cards the paging (position and the two arrows) is laid out but not drawn, so the header has the
                width it will have and the line of words beside it does not change its wrapping when the cards arrive. */}
            {onlyLeagueId && matches.length === 0 && (
              <span aria-hidden="true" className="invisible flex items-center gap-1.5">
                <span className="text-[11px] tabular-nums">{perPage === 1 ? t('matchStrip.position', { first: 1, total: 10 }) : t('matchStrip.positionRange', { first: 1, last: 6, total: 10 })}</span>
                <span className={BUTTON_CLASS}><ChevronLeft className="h-3.5 w-3.5" /></span>
                <span className={BUTTON_CLASS}><ChevronRight className="h-3.5 w-3.5" /></span>
              </span>
            )}
            {onlyLeagueId && matches.length > 0 && (
              <>
                <span className="text-[11px] tabular-nums text-gray-400" aria-live="polite">
                  {row.last <= row.first + 1
                    ? t('matchStrip.position', { first: row.first + 1, total: matches.length })
                    : t('matchStrip.positionRange', { first: row.first + 1, last: row.last, total: matches.length })}
                </span>
                <button type="button" onClick={() => row.page(-1)} disabled={row.atStart} className={BUTTON_CLASS}
                  aria-label={t('matchStrip.previousMatches')}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => row.page(1)} disabled={row.atEnd} className={BUTTON_CLASS}
                  aria-label={t('matchStrip.nextMatches')}>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <button type="button" onClick={refresh} className={BUTTON_CLASS} title={t('matchStrip.refresh')} aria-label={t('matchStrip.refreshLabel')}>
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {empty}

        {/* Home page: one chip per competition; tapping one scrolls to its group */}
        {showHome && (() => {
          const chipFor = (group: string, status: 'loading' | 'error' | 'none', stable: boolean) => {
            const count = byLeague[group]?.length ?? 0;
            const league = groupName(group);
            const state = count > 0 ? 'count' : status;
            return (
              <button
                key={group}
                type="button"
                onClick={() => jumpTo(group)}
                aria-label={count > 0 ? t('matchStrip.chipLabel.count', { league, count }) : t(`matchStrip.chipLabel.${status}`, { league })}
                className={`flex items-center gap-1.5 rounded-lg border border-[#2a2a2a] px-2 py-1 text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400 ${
                  stable ? 'flex-shrink-0 whitespace-nowrap ' : ''
                }${count > 0 ? 'bg-[#1a1a1a] text-gray-200 hover:border-[#3a3a3a] hover:bg-[#222222]' : 'bg-[#141414] text-[#94a3b8] hover:border-[#3a3a3a]'}`}
              >
                <span className={count > 0 ? '' : 'opacity-50'} aria-hidden="true"><LeagueBadge league={group} size={20} /></span>
                <span>{state === 'count' ? t('matchStrip.chip.count', { league, count }) : t(`matchStrip.chip.${state}`, { league })}</span>
              </button>
            );
          };
          const state = groupStatus === 'loading' ? 'loading' : groupStatus === 'error' ? 'error' : 'none';
          // Nothing to count anywhere (no matches in any competition, or no data): the chips' words are longer than while loading
          // ("no current data" against "…"), so a wrapping row would grow by a line or three. Here the row stays on one line and
          // slides sideways instead, inside the room the loading row took, so nothing below it moves.
          const allEmpty = state !== 'loading' && groups.every(g => !byLeague[g]?.length);
          if (!allEmpty) {
            return (
              <nav aria-label={t('matchStrip.jumpToCompetition')} className="mb-3 flex flex-wrap gap-2">
                {groups.map(group => chipFor(group, state, false))}
              </nav>
            );
          }
          return (
            <div className="mb-3 grid">
              {/* The loading row, laid out but not drawn: it gives the box the height the row had while loading. */}
              <div aria-hidden="true" className="invisible flex flex-wrap gap-2 [grid-area:1/1]">
                {groups.map(group => chipFor(group, 'loading', false))}
              </div>
              <nav
                aria-label={t('matchStrip.jumpToCompetition')}
                className="flex gap-2 self-start overflow-x-auto scrollbar-hide [grid-area:1/1]"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {groups.map(group => chipFor(group, state, true))}
              </nav>
            </div>
          );
        })()}

        {/* Home page: one sideways-scrolling row of competition groups */}
        {showHome && (
          <div
            ref={stripRef}
            className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-1 scrollbar-hide sm:mx-0 sm:px-0"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {groups.map((group, i) => (
              <CompetitionGroup
                key={group}
                announces={i === 0}
                group={group}
                matches={byLeague[group] ?? []}
                strengths={strengths}
                perPage={perPage}
                status={groupStatus}
                waking={waking}
                onOpen={setOpenMatch}
              />
            ))}
          </div>
        )}

        {/* League and Champions League pages: one sideways row of fixed-width cards */}
        {onlyLeagueId && matches.length > 0 && (
          <div
            ref={row.rowRef}
            onScroll={row.measure}
            tabIndex={0}
            aria-label={t('matchStrip.cardsSideways')}
            className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1 scrollbar-hide focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400 sm:mx-0 sm:snap-proximity sm:scroll-px-0 sm:px-0"
            style={{
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
              // Soft fade on the right edge while more cards are off-screen.
              ...(row.atEnd ? {} : {
                WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
                maskImage: 'linear-gradient(to right, #000 calc(100% - 48px), transparent)',
              }),
            }}
          >
            {matches.map(match => (
              <div key={match.id} className="w-[min(320px,calc(100vw-2rem))] flex-shrink-0 snap-start sm:w-[176px]">
                <MatchCard
                  match={match}
                  homeStrength={strengths[match.id]?.home}
                  awayStrength={strengths[match.id]?.away}
                  onOpen={setOpenMatch}
                />
              </div>
            ))}
          </div>
        )}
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
}
