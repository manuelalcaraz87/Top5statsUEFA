import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { addressPath, entityPageInfo, entityPath, LEAGUE_ADDRESSES } from '../../data/addresses.mjs';
import {
  STAT_KEYS, TAB_OF_CATEGORY, VIEWS, leagueCodeOfView, mainCategory, matchesOfView, viewFromParam, viewSlug,
  type Category as RoleCategory,
} from '../../data/playerPage.mjs';
import {
  loadClubsIndex, loadPlayer, loadPlayerMatches, loadPlayersIndex, useLoaded,
  type PlayerFile, type ViewEntry,
} from '../../services/playerData';
import { leagueIdForCompetition, opponentsFacedOf, type ScoreList } from '../../services/scoresService';
import { formatDate, formatDayMonth, formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { ClubCrest } from '../ClubCrest';
import { LeagueBadge } from '../LeagueBadge';
import { NoCurrentData } from '../NoCurrentData';
import { NotFound } from '../NotFound';
import { CATEGORIES } from '../top5/top5Data';
import { withAlpha } from '../top5/categoryColours';
import { OpponentsMeter, ScoreRing, formatScore } from '../top5/charts';
import { IngredientBars } from '../top5/panels';
import { HowCalculatedText, OpponentsInfo, formatStat } from '../top5/shared';
import { MatchesTable } from './MatchesTable';
import { SeasonChart } from './SeasonChart';

// The player page. It reads only the site's own published files under /data/
// (the index, this player's page file and his match list); it never asks a
// football data provider for anything, and the match strip is not shown here.

const GOLD = '#f4c95d';
const GREY = '#6b7280';
const ROLES: RoleCategory[] = ['striker', 'creator', 'defender', 'goalkeeper'];
const CARD = 'rounded-xl border border-[#2a2c33] bg-[#16181d] p-4';

/** Sets the browser tab's title and the canonical link for a page that is loaded from data. */
export function usePageHead(info: { title: string; canonical: string } | null) {
  useEffect(() => {
    if (!info) return;
    document.title = info.title;
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = info.canonical;
  }, [info?.title, info?.canonical]);
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="mx-auto max-w-[1800px] px-4 py-10 sm:px-6 lg:px-8">
      <div role="alert" className="rounded-xl border border-[#2a2c33] bg-[#16181d] p-5">
        <h1 className="text-display text-lg text-white">{t('playerPage.loadError.heading')}</h1>
        <p className="mt-2 text-sm text-gray-300">{t('playerPage.loadError.body')}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 min-h-[44px] rounded-lg border border-[#3a3d46] px-4 text-sm font-semibold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          {t('playerPage.loadError.retry')}
        </button>
      </div>
    </main>
  );
}

const hasAny = (file: PlayerFile, view: string) => !!file.views[view] && ROLES.some(r => file.views[view][r]);

/** The entry shown for a view: his main role, or the only role he has there. */
function entryIn(file: PlayerFile, view: string, main: RoleCategory): { category: RoleCategory; entry: ViewEntry } | null {
  const roles = file.views[view];
  if (!roles) return null;
  const category = roles[main] ? main : ROLES.find(r => roles[r]);
  return category ? { category, entry: roles[category]! } : null;
}

const scoreOf = (e: ViewEntry) => (e.ranked ? e.score : e.lastRanked.score);

function viewName(view: string): string {
  const code = leagueCodeOfView(view);
  return code ? t(`leagues.${code}.name`) : t('playerPage.competitions.all');
}

function rankText(rank: number, roleNoun: string, view: string): string {
  const code = leagueCodeOfView(view);
  if (!code) return t('playerPage.rank.europe', { rank, role: roleNoun });
  if (code === 'ucl') return t('playerPage.rank.championsLeague', { rank, role: roleNoun });
  return t('playerPage.rank.league', { rank, role: roleNoun, league: t(`leagues.${code}.name`) });
}

export function PlayerPage({ addressName }: { addressName: string }) {
  const [attempt, setAttempt] = useState(0);
  const [params, setParams] = useSearchParams();
  const index = useLoaded('players-index', loadPlayersIndex, attempt);
  const file = useLoaded(`player:${addressName}`, () => loadPlayer(addressName), attempt);
  const matchesFile = useLoaded(`matches:${addressName}`, () => loadPlayerMatches(addressName), attempt);
  const clubs = useLoaded('clubs-index', loadClubsIndex, attempt);

  const player = file.state === 'ready' ? file.data : null;
  usePageHead(player ? entityPageInfo('player', addressName, player.name) : null);
  useEffect(() => { window.scrollTo(0, 0); }, [addressName]);

  const clubAddresses = useMemo(() => new Set(clubs.state === 'ready' ? clubs.data.clubs.map(c => c.addressName) : []), [clubs]);
  const allMatches = matchesFile.state === 'ready' ? matchesFile.data.matches : null;

  // Not in the index, or no page file at all: the site's not-found page.
  if (index.state === 'ready' && !index.data.players.some(p => p.addressName === addressName)) return <NotFound />;
  if (file.state === 'notFound') return <NotFound />;
  if (file.state === 'error') return <LoadError onRetry={() => setAttempt(a => a + 1)} />;
  if (!player || index.state === 'loading') {
    return <div className="mx-auto max-w-[1800px] p-4 sm:p-6"><NoCurrentData loading /></div>;
  }

  const lang = pageLanguage();
  const main = mainCategory(player.position);
  const views = VIEWS.filter(v => hasAny(player, v));
  const view = viewFromParam(params.get('c'), views);
  const shown = entryIn(player, view, main);
  if (!shown) return <div className="mx-auto max-w-[1800px] p-4 sm:p-6"><NoCurrentData /></div>;
  const { category, entry } = shown;
  const tabId = TAB_OF_CATEGORY[category];
  const cat = CATEGORIES[tabId];
  const colour = cat.colour;
  const ranked = entry.ranked;
  const rankedNow = entry.ranked ? entry : null;
  const source = entry.ranked ? entry : entry.lastRanked;

  // The league: from the competition the file names, else from a domestic view he has.
  const leagueCode = [...views.map(v => {
    const e = player.views[v][category];
    return e && e.ranked ? leagueIdForCompetition(e.competition) : '';
  }), ...views.map(v => (v !== 'overall' && v !== 'champions-league' ? leagueCodeOfView(v) ?? '' : ''))].find(Boolean) ?? '';
  const leagueSlug = LEAGUE_ADDRESSES.find(l => l.code === leagueCode)?.slug;

  const viewMatches = allMatches ? matchesOfView(allMatches, view) : [];
  const lastDay = viewMatches.length ? viewMatches[viewMatches.length - 1].kickoff.slice(0, 10) : undefined;
  const chooseView = (v: string) => setParams(viewSlug(v) ? { c: viewSlug(v) } : {});
  const searchOf = (v: string) => (viewSlug(v) ? `?c=${viewSlug(v)}` : '');

  const creator = category !== 'creator' ? player.views[view]?.creator : undefined;
  const otherViews = views.filter(v => v !== view);

  return (
    <main className="mx-auto max-w-[1800px] px-4 py-5 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label={t('playerPage.breadcrumb')} className="mb-4 text-sm text-gray-400">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {leagueSlug && (
            <li className="flex items-center gap-2">
              <Link to={addressPath(leagueSlug)} className="hover:text-white hover:underline">{t(`leagues.${leagueCode}.name`)}</Link>
              <span aria-hidden="true">›</span>
            </li>
          )}
          <li className="flex items-center gap-2">
            <Link to={entityPath('club', player.club.addressName)} className="hover:text-white hover:underline">{player.club.name}</Link>
            <span aria-hidden="true">›</span>
          </li>
          <li aria-current="page" className="text-gray-200">{player.name}</li>
        </ol>
      </nav>

      {/* Header */}
      <header className={`${CARD} mb-4`}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md px-2 py-0.5 text-xs font-bold text-[#111111]" style={{ backgroundColor: colour }}>{cat.leaderLabel}</span>
              {leagueCode && <LeagueBadge league={leagueCode} size={26} />}
            </div>
            <h1 className="text-display break-words text-3xl text-white sm:text-4xl">{player.name}</h1>
            <p className="mt-2 flex items-center gap-2">
              <ClubCrest club={player.club.name} size={24} />
              <Link to={entityPath('club', player.club.addressName)} className="text-gray-200 underline-offset-2 hover:underline">{player.club.name}</Link>
            </p>
            {views.length > 1 && (
              <div role="group" aria-label={t('playerPage.competitions.label')} className="mt-4 flex flex-wrap gap-2">
                {views.map(v => {
                  const e = entryIn(player, v, main);
                  const on = v === view;
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={on}
                      onClick={() => chooseView(v)}
                      className="min-h-[44px] rounded-lg border px-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                      style={{ borderColor: on ? colour : '#2a2c33', backgroundColor: on ? withAlpha(colour, 0.22) : 'transparent' }}
                    >
                      {viewName(v)}
                      {e && <span className="ml-2 tabular-nums text-gray-300">{formatScore(scoreOf(e.entry))}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex items-center gap-4 sm:flex-col sm:items-center sm:gap-2">
            <ScoreRing
              score={source.score}
              colour={!ranked ? GREY : rankedNow!.rank === 1 ? GOLD : colour}
              gold={!!rankedNow && rankedNow.rank === 1}
              size={96}
              label={ranked ? undefined : t('playerPage.lastTopScore')}
            />
            <div className="min-w-0 text-sm sm:text-center">
              {rankedNow ? (
                <>
                  <p className="font-semibold text-white">{rankText(rankedNow.rank, cat.noun, view)}</p>
                  {rankedNow.score > 90 && <p className="mt-1 text-gray-300">{t('playerPage.aboveBest')}</p>}
                </>
              ) : (
                <p className="font-semibold text-gray-200">{formatDate(lang, `${entry.lastRanked.date}T12:00:00Z`, true)}</p>
              )}
            </div>
          </div>
        </div>
      </header>

      {!ranked && (
        <div role="status" className="mb-4 rounded-xl border border-[#3a3d46] bg-[#1b1d23] p-4">
          <h2 className="text-display text-base text-white">{t('playerPage.notRanked.heading')}</h2>
          <p className="mt-1 text-sm text-gray-300">{t('playerPage.notRanked.body', { date: formatDate(lang, `${entry.lastRanked.date}T12:00:00Z`, true) })}</p>
        </div>
      )}

      {rankedNow && <LastMatch entry={rankedNow} club={player.club.name} matches={allMatches} />}

      {/* Season stats */}
      <section aria-labelledby="stats-heading" className="mb-4">
        <h2 id="stats-heading" className="sr-only">{t('playerPage.stats.heading')}</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {STAT_KEYS[category].map(key => (
            <div key={key} className={`${CARD} min-w-0`}>
              <dt className="text-[11px] leading-tight text-gray-400">{t(`stats.${tabId}.${key}`)}</dt>
              <dd className="mt-1 text-2xl font-bold tabular-nums text-white">{formatStat(source.stats[key] ?? null)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* This season + Why this score */}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {matchesFile.state === 'error'
            ? <p className={`${CARD} text-sm text-gray-300`}>{t('playerPage.matchesError')}</p>
            : (
              <SeasonChart
                category={category}
                colour={colour}
                roleNoun={cat.noun}
                history={entry.history}
                matches={viewMatches}
                lastDay={lastDay}
              />
            )}
        </div>
        <section className={`${CARD} min-w-0`} aria-labelledby="why-heading">
          <h2 id="why-heading" className="text-display mb-3 text-base text-white">{t('playerPage.why.heading')}</h2>
          {source.ingredients.length === 0 ? (
            <p className="text-sm text-gray-400">{t('common.noCurrentData')}</p>
          ) : (
            <IngredientBars ingredients={source.ingredients} list={view as ScoreList} colour={colour} />
          )}
          <p className="mt-3 text-xs text-gray-400">{t('whyPanel.note', { noun: cat.noun })}</p>
          <div className="mt-4 border-t border-[#2a2c33] pt-3">
            <p className="mb-1 text-[11px] text-gray-400">{t('common.opponentsFaced')}<OpponentsInfo largeTarget /></p>
            <OpponentsMeter level={opponentsFacedOf(source)} colour={colour} />
          </div>
        </section>
      </div>

      <div className="mb-4">
        {matchesFile.state === 'loading'
          ? <NoCurrentData loading />
          : matchesFile.state === 'ready'
            ? <MatchesTable category={category} matches={viewMatches} clubAddresses={clubAddresses} />
            : <p className={`${CARD} text-sm text-gray-300`}>{t('playerPage.matchesError')}</p>}
      </div>

      {(creator || otherViews.length > 0) && (
        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {creator && (
            <section className={CARD} aria-labelledby="creator-heading">
              <h2 id="creator-heading" className="text-display mb-3 text-base text-white">{t('playerPage.alsoCreator.heading')}</h2>
              <div className="flex items-center gap-4">
                <ScoreRing
                  score={scoreOf(creator)}
                  colour={creator.ranked ? CATEGORIES.creators.colour : GREY}
                  size={64}
                  label={creator.ranked ? undefined : t('playerPage.lastTopScore')}
                />
                <p className="text-sm text-gray-200">
                  {creator.ranked ? rankText(creator.rank, CATEGORIES.creators.noun, view) : t('playerPage.notRanked.heading')}
                </p>
              </div>
            </section>
          )}
          {otherViews.length > 0 && (
            <section className={CARD} aria-labelledby="by-comp-heading">
              <h2 id="by-comp-heading" className="text-display mb-3 text-base text-white">{t('playerPage.byCompetition.heading')}</h2>
              <ul className="divide-y divide-[#2a2c33]">
                {otherViews.map(v => {
                  const e = entryIn(player, v, main)!;
                  return (
                    <li key={v}>
                      <Link
                        to={{ pathname: entityPath('player', addressName), search: searchOf(v) }}
                        className="flex min-h-[44px] items-center justify-between gap-3 py-2 text-sm text-white hover:underline"
                      >
                        <span>{viewName(v)}</span>
                        <span className="text-right tabular-nums text-gray-300">
                          {formatScore(scoreOf(e.entry))}
                          <span className="ml-2 text-gray-400">{e.entry.ranked ? t('playerPage.byCompetition.rank', { rank: e.entry.rank }) : t('playerPage.byCompetition.notRanked')}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}

      <HowCalculatedText id={tabId} inCompetition={view !== 'overall'} list={view as ScoreList} ingredients={source.ingredients.length ? source.ingredients : null} />
    </main>
  );
}

/** "Roma 0–0 Sporting CP · Champions League · 8 Dec" then the score and rank change. */
function LastMatch({ entry, club, matches }: { entry: Extract<ViewEntry, { ranked: true }>; club: string; matches: { kickoff: string; competition: string }[] | null }) {
  const lang = pageLanguage();
  const c = entry.change;
  if (!c || !c.opponent || !c.matchKickoff || c.goalsFor === undefined || c.goalsAgainst === undefined) return null;
  const home = c.home === false ? c.opponent : club;
  const away = c.home === false ? club : c.opponent;
  const homeGoals = c.home === false ? c.goalsAgainst : c.goalsFor;
  const awayGoals = c.home === false ? c.goalsFor : c.goalsAgainst;
  const competitionView = matches?.find(m => m.kickoff === c.matchKickoff)?.competition;
  const competitionCode = competitionView ? leagueCodeOfView(competitionView) : null;
  const params = { home, away, homeGoals, awayGoals, date: formatDayMonth(lang, c.matchKickoff), competition: competitionCode ? t(`leagues.${competitionCode}.name`) : undefined };

  const parts: string[] = [];
  if (c.played === false) {
    parts.push(t('playerPage.lastMatch.didNotPlay'));
  } else {
    parts.push(c.scoreBefore === null || c.scoreBefore === undefined
      ? t('playerPage.lastMatch.scoreNow', { now: formatOneDecimal(lang, entry.score) })
      : t('playerPage.lastMatch.score', { before: formatOneDecimal(lang, c.scoreBefore), now: formatOneDecimal(lang, entry.score) }));
    if (c.rankBefore === null) parts.push(t('playerPage.lastMatch.newInRankings'));
    else if (c.rankBefore !== undefined) {
      parts.push(c.rankBefore === entry.rank
        ? t('playerPage.lastMatch.still', { rank: entry.rank })
        : t(c.rankBefore > entry.rank ? 'playerPage.lastMatch.up' : 'playerPage.lastMatch.down', { rank: c.rankBefore }));
    }
  }
  return (
    <section className={`${CARD} mb-4`} aria-label={t('playerPage.lastMatch.label')}>
      <p className="text-sm font-semibold text-white">
        {t(params.competition ? 'playerPage.lastMatch.line' : 'playerPage.lastMatch.lineNoCompetition', params)}
      </p>
      <p className="mt-1 text-sm text-gray-300">{parts.join(t('playerPage.lastMatch.separator'))}</p>
    </section>
  );
}
