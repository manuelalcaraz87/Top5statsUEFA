import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { compareLink } from '../../data/compare.mjs';
import { addressPath, entityPageInfo, entityPath, LEAGUE_ADDRESSES } from '../../data/addresses.mjs';
import {
  STAT_KEYS, TAB_OF_CATEGORY, VIEWS, chosenView, matchesOfView, roleLinkSearch, viewSlug,
  type Category as RoleCategory,
} from '../../data/playerPage.mjs';
import { cardStatKeys } from '../../data/statsV31.mjs';
import { statLabel, statValueText } from '../../services/statText';
import { loadClub, loadClubMatches, loadClubsIndex, useLoaded, type ClubView } from '../../services/playerData';
import { badgeText, isV31, leagueIdForCompetition, rulesVersionOfPageFile, type ScoreList } from '../../services/scoresService';
import { formatOneDecimal } from '../../text/format.mjs';
import { PhoneLabel } from '../PhoneLabel';
import { pageLanguage, t, tryText } from '../../text/text.mjs';
import { ClubCrest } from '../ClubCrest';
import { LeagueBadge } from '../LeagueBadge';
import { NoCurrentData, PageLoading } from '../NoCurrentData';
import { NotFound } from '../NotFound';
import { ClubExtras } from '../top5/ClubExtras';
import { StreakBadge } from '../top5/StreakBadge';
import { withAlpha } from '../top5/categoryColours';
import { ScoreRing, formatScore } from '../top5/charts';
import { HowCalculatedText } from '../top5/shared';
import { RulesNoteView } from '../RulesNote';
import { CATEGORIES } from '../top5/top5Data';
import { MatchesTable } from './MatchesTable';
import { CARD, LastMatch, StatTiles, WhyThisScore, clubRankText, rankText, viewName } from './PageParts';
import { LoadError, usePageHead } from './PlayerPage';
import { SeasonChart } from './SeasonChart';
import { SquadSection } from './SquadSection';

// The club page. Like the player page it reads only the site's own published
// files under /data/ (the index, this club's page file and its match list); it
// never asks a football data provider for anything.

const GOLD = '#f4c95d';
const ROLES: RoleCategory[] = ['striker', 'creator', 'defender', 'goalkeeper'];
const CLUB_STAT_KEYS = ['points', 'wonDrawnLost', 'goalsScored', 'goalsConceded', 'cleanSheets'];

export function ClubPage({ addressName }: { addressName: string }) {
  const [attempt, setAttempt] = useState(0);
  const [params, setParams] = useSearchParams();
  const index = useLoaded('clubs-index', loadClubsIndex, attempt);
  const file = useLoaded(`club:${addressName}`, () => loadClub(addressName), attempt);
  const matchesFile = useLoaded(`club-matches:${addressName}`, () => loadClubMatches(addressName), attempt);

  const club = file.state === 'ready' ? file.data : null;
  usePageHead(club ? entityPageInfo('club', addressName, club.name) : null);
  useEffect(() => { window.scrollTo(0, 0); }, [addressName]);

  const clubAddresses = useMemo(() => new Set(index.state === 'ready' ? index.data.clubs.map(c => c.addressName) : []), [index]);
  const allMatches = matchesFile.state === 'ready' ? matchesFile.data.matches : null;

  // Not in the index, or no page file at all: the site's not-found page.
  if (index.state === 'ready' && !index.data.clubs.some(c => c.addressName === addressName)) return <NotFound />;
  // A page file that is missing for a name the index lists is a data fault, not a page that does not exist: only a name the index
  // does not list is "not found". If the index itself could not be read, a missing file is a failed load too.
  if (file.state === 'error' || (file.state === 'notFound' && index.state !== 'loading')) return <LoadError onRetry={() => setAttempt(a => a + 1)} />;
  if (!club || index.state === 'loading') {
    return <PageLoading />;
  }

  const lang = pageLanguage();
  const views = VIEWS.filter(v => club.views[v]);
  if (views.length === 0) return <div className="mx-auto max-w-[1800px] p-4 sm:p-6"><NoCurrentData /></div>;
  // A club outside the five leagues has only the Champions League view.
  const view = chosenView(params.get('c'), views);
  const entry: ClubView = club.views[view];
  const cat = CATEGORIES.clubs;
  const colour = cat.colour;
  const inChampionsLeague = view === 'champions-league';

  // The league chip and breadcrumb: its own league, or the Champions League for a club outside the five.
  const homeLeague = leagueIdForCompetition(club.competition);
  const crumbLeague = homeLeague || 'ucl';
  const crumbSlug = LEAGUE_ADDRESSES.find(l => l.code === crumbLeague)?.slug;

  // The all-competitions view shows every match in the chart and the table (the chart's running total counts league matches only);
  // a league or the Champions League shows its own.
  const chartMatches = allMatches ? (view === 'overall' ? allMatches : matchesOfView(allMatches, view)) : [];
  const tableMatches = chartMatches;
  const lastDay = chartMatches.length ? chartMatches[chartMatches.length - 1].kickoff.slice(0, 10) : undefined;
  const chooseView = (v: string) => setParams(viewSlug(v) ? { c: viewSlug(v) } : {});

  const badge = entry.badges[0] ? badgeText(entry.badges[0], view as ScoreList) : null;
  const adjustment = entry.championsLeagueAdjustment;
  const labelGroup = view === 'overall' ? 'clubsHome' : 'clubs';
  const v31 = isV31(rulesVersionOfPageFile(club));

  return (
    <>
      <RulesNoteView rules={rulesVersionOfPageFile(club)} />
    <main className="mx-auto max-w-[1800px] px-4 py-5 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label={t('playerPage.breadcrumb')} className="mb-4 text-sm text-gray-400">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {crumbSlug && (
            <li className="flex items-center gap-2">
              <Link to={addressPath(crumbSlug)} className="hover:text-white hover:underline">{t(`leagues.${crumbLeague}.name`)}</Link>
              <span aria-hidden="true">›</span>
            </li>
          )}
          <li aria-current="page" className="text-gray-200">{club.name}</li>
        </ol>
      </nav>

      {/* Header */}
      <header className={`${CARD} mb-4`}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md px-2 py-0.5 text-xs font-bold text-[#111111]" style={{ backgroundColor: colour }}>{cat.leaderLabel}</span>
              {homeLeague && <LeagueBadge league={homeLeague} size={26} />}
              <StreakBadge badge={badge} colour={colour} />
            </div>
            <div className="flex items-center gap-3">
              <ClubCrest club={club.name} addressName={club.addressName} size={44} />
              <h1 className="text-display min-w-0 break-words text-3xl text-white sm:text-4xl">{club.name}</h1>
            </div>
            <p className="mt-3">
              <Link
                to={compareLink({ category: 'clubs', view, names: [addressName] })}
                aria-label={t('compare.buttonLabel', { name: club.name })}
                data-compare-button
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#3a3d46] px-4 text-sm font-semibold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {t('compare.button')}
              </Link>
            </p>
            {entry.form.length > 0 && (
              <div className="mt-3">
                <ClubExtras
                  entry={{ form: entry.form, championsLeague: null, clAdjustment: null }}
                  lastFiveLabel={inChampionsLeague ? t('clubPage.lastFiveChampions') : t('clubPage.lastFive')}
                />
              </div>
            )}
            {views.length > 1 && (
              <div role="group" aria-label={t('playerPage.competitions.label')} className="mt-4 flex flex-wrap gap-2">
                {views.map(v => {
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
                      <span className="ml-2 tabular-nums text-gray-300">{formatScore(club.views[v].score)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex items-center gap-4 sm:flex-col sm:items-center sm:gap-2">
            <ScoreRing score={entry.score} colour={entry.rank === 1 ? GOLD : colour} gold={entry.rank === 1} size={96} fewMatches={entry.fewMatches ? 'club' : undefined} />
            <div className="min-w-0 text-sm sm:text-center">
              <p className="font-semibold text-white">{clubRankText(entry.rank, view)}</p>
              {typeof adjustment === 'number' && adjustment !== 0 && (
                <p className="mt-1 text-gray-300">
                  {t('clubPage.includes', { value: `${adjustment > 0 ? '+' : '−'}${formatOneDecimal(lang, Math.abs(adjustment))}` })}
                </p>
              )}
            </div>
          </div>
        </div>
      </header>

      <LastMatch entry={{ score: entry.score, rank: entry.rank, change: entry.change }} club={club.name} matches={allMatches} />

      {/* Season stats */}
      {v31
        ? <StatTiles keys={cardStatKeys('club', entry.stats)} label={key => statLabel('clubs', key)} short={key => statLabel('clubs', key, true)} stats={entry.stats} tabId="clubs" />
        : <StatTiles keys={CLUB_STAT_KEYS} label={key => t(`stats.${labelGroup}.${key}`)} short={key => (labelGroup === 'clubs' ? tryText(`statsShort.clubs.${key}`) : null)} stats={entry.stats} />}

      {/* This season + Why this score */}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {matchesFile.state === 'error'
            ? <p className={`${CARD} text-sm text-gray-300`}>{t('clubPage.matchesError')}</p>
            : (
              <SeasonChart
                subject="club"
                category="club"
                colour={colour}
                roleNoun={cat.noun}
                history={entry.history}
                matches={chartMatches}
                lastDay={lastDay}
                leagueTotalOnly={view === 'overall'}
              />
            )}
        </div>
        <WhyThisScore
          ingredients={entry.ingredients}
          list={view as ScoreList}
          colour={colour}
          noun={cat.noun}
          opponents={entry}
          adjustment={view === 'overall' ? adjustment : undefined}
          v31={v31 ? { tabId: 'clubs', stats: entry.stats, ingredientMax: entry.ingredientMax } : undefined}
        />
      </div>

      {/* The club's best in each role */}
      <section className="mb-4" aria-labelledby="best-heading">
        <h2 id="best-heading" className="text-display mb-3 text-base text-white">{t('clubPage.best.heading', { club: club.name })}</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {ROLES.map(role => {
            const tabId = TAB_OF_CATEGORY[role];
            const roleCat = CATEGORIES[tabId];
            const leader = entry.leaders[role];
            return (
              <li key={role} className="flex">
                {leader ? (
                  <Link
                    to={{ pathname: entityPath('player', leader.addressName), search: roleLinkSearch(tabId) }}
                    className="flex w-full flex-col rounded-xl border border-[#2a2c33] border-t-4 bg-[#16181d] p-4 transition-colors hover:bg-[#1b1e24] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    style={{ borderTopColor: roleCat.colour }}
                  >
                    <span className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest" style={{ color: roleCat.colour }}>
                      <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: roleCat.colour }} />
                      {roleCat.leaderLabel}
                    </span>
                    <span className="flex items-center gap-4">
                      <ScoreRing score={leader.score} colour={roleCat.colour} gold={leader.rank === 1} size={64} />
                      <span className="min-w-0">
                        <span className="block break-words font-semibold text-white underline-offset-2 hover:underline">{leader.name}</span>
                        <span className="mt-0.5 block text-xs text-gray-300">{rankText(leader.rank, roleCat.noun, view)}</span>
                      </span>
                    </span>
                    <dl className="mt-3 space-y-1 border-t border-[#2a2c33] pt-3">
                      {(v31 ? cardStatKeys(role, leader.stats) : STAT_KEYS[role]).map(key => (
                        <div key={key} className="flex items-baseline justify-between gap-2 text-sm">
                          <dt className="text-gray-300">{v31 ? statLabel(tabId, key, true) : <PhoneLabel full={t(`stats.${tabId}.${key}`)} short={tryText(`statsShort.${tabId}.${key}`)} />}</dt>
                          <dd className="shrink-0 tabular-nums text-gray-100">{v31 ? statValueText(tabId, key, leader.stats[key]) : leader.stats[key] ?? '–'}</dd>
                        </div>
                      ))}
                    </dl>
                  </Link>
                ) : (
                  <div className="flex w-full flex-col rounded-xl border border-[#2a2c33] border-t-4 bg-[#16181d] p-4" style={{ borderTopColor: roleCat.colour }}>
                    <span className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest" style={{ color: roleCat.colour }}>
                      <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: roleCat.colour }} />
                      {roleCat.leaderLabel}
                    </span>
                    <p className="text-sm text-gray-300">{t('clubPage.best.none')}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <SquadSection entry={entry} view={view} />

      <div className="mb-4">
        {matchesFile.state === 'loading'
          ? <NoCurrentData loading />
          : matchesFile.state === 'ready'
            ? <MatchesTable category="club" matches={tableMatches} clubAddresses={clubAddresses} />
            : <p className={`${CARD} text-sm text-gray-300`}>{t('clubPage.matchesError')}</p>}
      </div>

      <HowCalculatedText rules={rulesVersionOfPageFile(club)} id="clubs" inCompetition={view !== 'overall'} list={view as ScoreList} ingredients={entry.ingredients.length ? entry.ingredients : null} />
    </main>
    </>
  );
}
