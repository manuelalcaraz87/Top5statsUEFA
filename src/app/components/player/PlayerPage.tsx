import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { compareLink } from '../../data/compare.mjs';
import { addressPath, entityPageInfo, entityPath, LEAGUE_ADDRESSES, type PageInfo } from '../../data/addresses.mjs';
import { CARD_KEYS, cardStatKeys } from '../../data/statsV31.mjs';
import {
  STAT_KEYS, TAB_OF_CATEGORY, ROLE_ORDER, defaultRole, leagueCodeOfView, matchesOfView, noEntryReason, pageSearch, roleFromParam, rolesOf, viewFromParam, viewsOf,
  withDidNotPlay, workedOutStats,
  type Category as RoleCategory,
} from '../../data/playerPage.mjs';
import {
  loadClubMatches, loadClubsIndex, loadPlayer, loadPlayerMatches, loadPlayersIndex, useLoaded,
  type ViewEntry,
} from '../../services/playerData';
import { isV31, leagueIdForCompetition, rulesVersionOfPageFile, type ScoreList } from '../../services/scoresService';
import { setPageHead } from '../../data/pageHead';
import { formatDate } from '../../text/format.mjs';
import { pageLanguage, t, tryText } from '../../text/text.mjs';
import { ClubCrest } from '../ClubCrest';
import { LeagueBadge } from '../LeagueBadge';
import { NoCurrentData } from '../NoCurrentData';
import { NotFound } from '../NotFound';
import { CATEGORIES } from '../top5/top5Data';
import { withAlpha } from '../top5/categoryColours';
import { ScoreRing, formatScore } from '../top5/charts';
import { HowCalculatedText } from '../top5/shared';
import { RulesNoteView } from '../RulesNote';
import { LastMatch, CARD, StatTiles, WhyThisScore, rankText, viewName } from './PageParts';
import { MatchesTable } from './MatchesTable';
import { SeasonChart } from './SeasonChart';

// The player page. It reads only the site's own published files under /data/
// (the index, this player's page file and his match list); it never asks a
// football data provider for anything, and the match strip is not shown here.

const GOLD = '#f4c95d';
const GREY = '#6b7280';

/** Sets the head (title, canonical link, language links) for a page that is loaded from data. */
export function usePageHead(info: PageInfo | null) {
  useEffect(() => {
    if (info) setPageHead(info);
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

const scoreOf = (e: ViewEntry) => (e.ranked ? e.score : e.lastRanked.score);

export function PlayerPage({ addressName }: { addressName: string }) {
  const [attempt, setAttempt] = useState(0);
  const [params, setParams] = useSearchParams();
  const index = useLoaded('players-index', loadPlayersIndex, attempt);
  const file = useLoaded(`player:${addressName}`, () => loadPlayer(addressName), attempt);
  const matchesFile = useLoaded(`matches:${addressName}`, () => loadPlayerMatches(addressName), attempt);
  const clubs = useLoaded('clubs-index', loadClubsIndex, attempt);

  const player = file.state === 'ready' ? file.data : null;
  // His current club's match list, for the matches he did not play. If it cannot be loaded his own matches are shown, as before.
  const clubAddress = player?.club.addressName ?? '';
  const clubMatchesFile = useLoaded(`club-matches:${clubAddress}`, () => (clubAddress ? loadClubMatches(clubAddress) : Promise.reject({ status: 0 })), attempt);
  usePageHead(player ? entityPageInfo('player', addressName, player.name, undefined, { club: player.club.name, role: defaultRole(player.position, rolesOf(player)) }) : null);
  useEffect(() => { window.scrollTo(0, 0); }, [addressName]);

  const clubAddresses = useMemo(() => new Set(clubs.state === 'ready' ? clubs.data.clubs.map(c => c.addressName) : []), [clubs]);
  const allMatches = matchesFile.state === 'ready' ? matchesFile.data.matches : null;
  const clubMatches = clubMatchesFile.state === 'ready' ? clubMatchesFile.data.matches : null;

  const roles = player ? rolesOf(player) : [];
  const fallbackRole = player ? defaultRole(player.position, roles) : 'creator';
  const role = player ? roleFromParam(params.get('r'), player.position, roles) : fallbackRole;

  // A ?r= that names his default role is the same page as no ?r=: tidy the address (the canonical link never has it).
  const rParam = params.get('r');
  useEffect(() => {
    if (rParam && player && role === fallbackRole) {
      setParams(prev => { const next = new URLSearchParams(prev); next.delete('r'); return next; }, { replace: true });
    }
  }, [rParam, role, fallbackRole, player, setParams]);

  const views = player ? viewsOf(player, allMatches) : [];
  const wanted = viewFromParam(params.get('c'), views);
  const view = views.includes(wanted) ? wanted : views[0];
  const viewMatches = useMemo(() => (allMatches ? matchesOfView(allMatches, view) : []), [allMatches, view]);
  const shownMatches = useMemo(
    () => (allMatches ? withDidNotPlay(allMatches, viewMatches, clubMatches, view) : viewMatches),
    [allMatches, viewMatches, clubMatches, view],
  );
  const rulesV31 = player ? isV31(rulesVersionOfPageFile(player)) : false;
  const workedOut = useMemo(() => workedOutStats(role, viewMatches, rulesV31 ? CARD_KEYS[role] : undefined), [role, viewMatches, rulesV31]);

  // Not in the index, or no page file at all: the site's not-found page.
  if (index.state === 'ready' && !index.data.players.some(p => p.addressName === addressName)) return <NotFound />;
  if (file.state === 'notFound') return <NotFound />;
  if (file.state === 'error') return <LoadError onRetry={() => setAttempt(a => a + 1)} />;
  // A ?c= can name a competition only his match list knows about, so wait for it before choosing.
  if (!player || index.state === 'loading' || (params.get('c') && matchesFile.state === 'loading')) {
    return <div className="mx-auto max-w-[1800px] p-4 sm:p-6"><NoCurrentData loading /></div>;
  }
  if (views.length === 0) return <div className="mx-auto max-w-[1800px] p-4 sm:p-6"><NoCurrentData /></div>;

  const lang = pageLanguage();
  const category = role;
  const entry: ViewEntry | null = player.views[view]?.[category] ?? null;
  const tabId = TAB_OF_CATEGORY[category];
  const cat = CATEGORIES[tabId];
  const colour = cat.colour;
  const missing = entry ? null : noEntryReason(player, view, category);
  // "All competitions" has sentences of its own; a single competition has its "in ..." phrase.
  const viewCode = leagueCodeOfView(view);
  const inView = t(`in.${viewCode ?? 'all'}`);
  const ranked = !!entry?.ranked;
  const rankedNow = entry && entry.ranked ? entry : null;
  const source = entry ? (entry.ranked ? entry : entry.lastRanked) : null;

  // The league: from the competition the file names, else from a domestic view he has.
  const leagueCode = [...views.map(v => {
    const e = player.views[v]?.[category];
    return e && e.ranked ? leagueIdForCompetition(e.competition) : '';
  }), ...views.map(v => (v !== 'overall' && v !== 'champions-league' ? leagueCodeOfView(v) ?? '' : ''))].find(Boolean) ?? '';
  const leagueSlug = LEAGUE_ADDRESSES.find(l => l.code === leagueCode)?.slug;

  const lastDay = viewMatches.length ? viewMatches[viewMatches.length - 1].kickoff.slice(0, 10) : undefined;
  const go = (v: string, r: RoleCategory) => setParams(new URLSearchParams(pageSearch(v, r, fallbackRole)));
  const searchOf = (v: string, r: RoleCategory = role) => pageSearch(v, r, fallbackRole);

  // Stat cards: his page file's numbers, or (in a competition he is not ranked in) those worked out from his match list.
  // Under rules v3.1 the tiles are the keys of the file's block that a card shows, in its order (as many as it gives).
  const v31 = rulesV31;
  const statKeys = v31
    ? (source ? cardStatKeys(category, source.stats) : cardStatKeys(category, null).filter(k => k in workedOut))
    : source ? STAT_KEYS[category] : STAT_KEYS[category].filter(k => k in workedOut);
  const stats: Record<string, string | number | null> = source ? source.stats : workedOut;

  const otherRoles = roles.filter(r => r !== role && player.views[view]?.[r]);
  const otherViews = views.filter(v => v !== view);

  return (
    <>
      <RulesNoteView rules={rulesVersionOfPageFile(player)} />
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
            <p className="mt-3">
              <Link
                to={compareLink({ category: tabId, view, names: [addressName] })}
                aria-label={t('compare.buttonLabel', { name: player.name })}
                data-compare-button
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#3a3d46] px-4 text-sm font-semibold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {t('compare.button')}
              </Link>
            </p>
            {roles.length > 1 && (
              <div role="group" aria-label={t('playerPage.roles.label')} className="mt-4 flex flex-wrap gap-2">
                {ROLE_ORDER.filter(r => roles.includes(r)).map(r => {
                  const on = r === role;
                  const roleColour = CATEGORIES[TAB_OF_CATEGORY[r]].colour;
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={on}
                      onClick={() => go(view, r)}
                      className="min-h-[44px] rounded-lg border px-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                      style={{ borderColor: on ? roleColour : '#2a2c33', backgroundColor: on ? withAlpha(roleColour, 0.22) : 'transparent' }}
                    >
                      {CATEGORIES[TAB_OF_CATEGORY[r]].leaderLabel}
                    </button>
                  );
                })}
              </div>
            )}
            {views.length > 1 && (
              <div role="group" aria-label={t('playerPage.competitions.label')} className="mt-4 flex flex-wrap gap-2">
                {views.map(v => {
                  const e = player.views[v]?.[category];
                  const on = v === view;
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={on}
                      onClick={() => go(v, role)}
                      className="min-h-[44px] rounded-lg border px-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                      style={{ borderColor: on ? colour : '#2a2c33', backgroundColor: on ? withAlpha(colour, 0.22) : 'transparent' }}
                    >
                      {viewName(v)}
                      {e && <span className="ml-2 tabular-nums text-gray-300">{formatScore(scoreOf(e))}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          {source && entry && (
            <div className="flex items-center gap-4 sm:flex-col sm:items-center sm:gap-2">
              <ScoreRing
                score={source.score}
                colour={!ranked ? GREY : rankedNow!.rank === 1 ? GOLD : colour}
                gold={!!rankedNow && rankedNow.rank === 1}
                size={96}
                label={ranked ? undefined : t('playerPage.lastTopScore')}
                fewMatches={rankedNow?.fewMatches ? 'player' : undefined}
              />
              <div className="min-w-0 text-sm sm:text-center">
                {rankedNow ? (
                  <>
                    <p className="font-semibold text-white">{rankText(rankedNow.rank, cat.noun, view)}</p>
                    {rankedNow.score > 90 && <p className="mt-1 text-gray-300">{t('playerPage.aboveBest')}</p>}
                  </>
                ) : (
                  !entry.ranked && <p className="font-semibold text-gray-200">{formatDate(lang, `${entry.lastRanked.date}T12:00:00Z`, true)}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {entry && !entry.ranked && (
        <div role="status" className="mb-4 rounded-xl border border-[#3a3d46] bg-[#1b1d23] p-4">
          <h2 className="text-display text-base text-white">{t('playerPage.notRanked.heading')}</h2>
          <p className="mt-1 text-sm text-gray-300">{t('playerPage.notRanked.body', { date: formatDate(lang, `${entry.lastRanked.date}T12:00:00Z`, true) })}</p>
        </div>
      )}
      {!entry && (
        <div role="status" className="mb-4 rounded-xl border border-[#3a3d46] bg-[#1b1d23] p-4">
          {missing && missing.type === 'otherRole' ? (
            <p className="text-sm text-gray-200">
              {t(viewCode ? 'playerPage.notRankedAsIn' : 'playerPage.notRankedAsInAll', { role: cat.noun, inCompetition: inView })}{' '}
              <Link
                to={{ pathname: entityPath('player', addressName), search: searchOf(view, missing.role) }}
                className="font-semibold text-white underline underline-offset-2"
              >
                {t('playerPage.alsoRanked.link', { role: CATEGORIES[TAB_OF_CATEGORY[missing.role]].noun })}
              </Link>
            </p>
          ) : (
            <p className="text-sm text-gray-200">{t(viewCode ? 'playerPage.notRankedIn' : 'playerPage.notRankedInAll', { inCompetition: inView })}</p>
          )}
        </div>
      )}

      {rankedNow && <LastMatch entry={rankedNow} club={player.club.name} matches={allMatches} />}

      {/* Season stats */}
      {statKeys.length > 0 && <StatTiles keys={statKeys} label={key => t(v31 ? `statsV31.${tabId}.${key}` : `stats.${tabId}.${key}`)} short={key => (v31 ? tryText(`statsV31Short.${tabId}.${key}`) : tryText(`statsShort.${tabId}.${key}`))} stats={stats} tabId={v31 ? tabId : undefined} />}

      {/* This season + Why this score */}
      <div className={`mb-4 grid grid-cols-1 gap-4 ${entry ? 'lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]' : ''}`}>
        <div className="min-w-0">
          {matchesFile.state === 'error'
            ? <p className={`${CARD} text-sm text-gray-300`}>{t('playerPage.matchesError')}</p>
            : (
              <SeasonChart
                category={category}
                colour={colour}
                roleNoun={cat.noun}
                history={entry ? entry.history : []}
                matches={shownMatches}
                lastDay={lastDay}
                hasScore={!!entry}
              />
            )}
        </div>
        {source && <WhyThisScore ingredients={source.ingredients} list={view as ScoreList} colour={colour} noun={cat.noun} opponents={source} v31={v31 ? { tabId, stats: source.stats, ingredientMax: source.ingredientMax } : undefined} />}
      </div>

      <div className="mb-4">
        {matchesFile.state === 'loading'
          ? <NoCurrentData loading />
          : matchesFile.state === 'ready'
            ? <MatchesTable category={category} matches={shownMatches} clubAddresses={clubAddresses} />
            : <p className={`${CARD} text-sm text-gray-300`}>{t('playerPage.matchesError')}</p>}
      </div>

      {(otherRoles.length > 0 || otherViews.length > 0) && (
        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {otherRoles.map(r => {
            const other = player.views[view]![r]!;
            const otherCat = CATEGORIES[TAB_OF_CATEGORY[r]];
            return (
              <section key={r} className={CARD} aria-labelledby={`also-${r}-heading`}>
                <h2 id={`also-${r}-heading`} className="text-display mb-3 text-base text-white">{t('playerPage.alsoRanked.heading', { role: otherCat.noun })}</h2>
                <Link
                  to={{ pathname: entityPath('player', addressName), search: searchOf(view, r) }}
                  className="-m-2 flex min-h-[44px] items-center gap-4 rounded-lg p-2 hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                  <ScoreRing
                    score={scoreOf(other)}
                    colour={other.ranked ? otherCat.colour : GREY}
                    size={64}
                    label={other.ranked ? undefined : t('playerPage.lastTopScore')}
                  />
                  <span className="min-w-0 text-sm">
                    <span className="block text-gray-200">
                      {other.ranked ? rankText(other.rank, otherCat.noun, view) : t('playerPage.notRanked.heading')}
                    </span>
                    <span className="mt-1 block font-semibold text-white underline underline-offset-2">{t('playerPage.alsoRanked.link', { role: otherCat.noun })}</span>
                  </span>
                </Link>
              </section>
            );
          })}
          {otherViews.length > 0 && (
            <section className={CARD} aria-labelledby="by-comp-heading">
              <h2 id="by-comp-heading" className="text-display mb-3 text-base text-white">{t('playerPage.byCompetition.heading')}</h2>
              <ul className="divide-y divide-[#2a2c33]">
                {otherViews.map(v => {
                  const e = player.views[v]?.[category];
                  return (
                    <li key={v}>
                      <Link
                        to={{ pathname: entityPath('player', addressName), search: searchOf(v) }}
                        className="flex min-h-[44px] items-center justify-between gap-3 py-2 text-sm text-white hover:underline"
                      >
                        <span>{viewName(v)}</span>
                        <span className="text-right tabular-nums text-gray-300">
                          {e ? (
                            <>
                              {formatScore(scoreOf(e))}
                              <span className="ml-2 text-gray-400">{e.ranked ? t('playerPage.byCompetition.rank', { rank: e.rank }) : t('playerPage.byCompetition.notRanked')}</span>
                            </>
                          ) : <span className="text-gray-400">{t('playerPage.byCompetition.notRankedThere')}</span>}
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

      {source && <HowCalculatedText rules={rulesVersionOfPageFile(player)} id={tabId} inCompetition={view !== 'overall'} list={view as ScoreList} ingredients={source.ingredients.length ? source.ingredients : null} />}
    </main>
    </>
  );
}
