import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { compareLink } from '../../data/compare.mjs';
import { addressPath, entityPageInfo, entityPath, infoPath, LEAGUE_ADDRESSES, tabSlug } from '../../data/addresses.mjs';
import {
  STAT_KEYS, TAB_OF_CATEGORY, VIEWS, chosenView, leagueCodeOfView, matchesOfView, roleLinkSearch, viewSlug,
  type Category as RoleCategory,
} from '../../data/playerPage.mjs';
import { cardStatKeys } from '../../data/statsV31.mjs';
import { statLabel, statValueText } from '../../services/statText';
import { loadClub, loadClubMatches, loadClubsIndex, loadSquadTotals, useLoaded, type ClubView } from '../../services/playerData';
import { badgeText, isV31, leagueIdForCompetition, rulesVersionOfPageFile, type ScoreEntry, type ScoreList } from '../../services/scoresService';
import { formatOneDecimal } from '../../text/format.mjs';
import { PhoneLabel } from '../PhoneLabel';
import { pageLanguage, t, tryText } from '../../text/text.mjs';
import { LeagueBadge } from '../LeagueBadge';
import { LoadError, NoCurrentData, PageLoading, usePageHead } from '../NoCurrentData';
import { NotFound } from '../NotFound';
import { ClubExtras } from '../top5/ClubExtras';
import { StreakBadge } from '../top5/StreakBadge';
import { FewMatchesMark } from '../top5/FewMatchesMark';
import { ScoreRing, formatScore } from '../top5/charts';
import { HowCalculatedText } from '../top5/shared';
import { RulesNoteView } from '../RulesNote';
import { CATEGORIES, championsLeagueRecord } from '../top5/top5Data';
import { MatchesTable } from './MatchesTable';
import { CARD, LastMatch, Opponents, StatTiles, WhyThisScore, clubRankText, rankLines, rankText, viewName } from './PageParts';
import { Hero, HeroName, HeroScore, Onward } from './Hero';
import { SeasonChart } from './SeasonChart';
import { SquadSection } from './SquadSection';

// The club page. Like the player page it reads only the site's own published
// files under /data/ (the index, this club's page file and its match list); it
// never asks a football data provider for anything.

const ROLES: RoleCategory[] = ['striker', 'creator', 'defender', 'goalkeeper'];
const CLUB_STAT_KEYS = ['points', 'wonDrawnLost', 'goalsScored', 'goalsConceded', 'cleanSheets'];

export function ClubPage({ addressName }: { addressName: string }) {
  const [attempt, setAttempt] = useState(0);
  const [params, setParams] = useSearchParams();
  const index = useLoaded('clubs-index', loadClubsIndex, attempt);
  const file = useLoaded(`club:${addressName}`, () => loadClub(addressName), attempt);
  const matchesFile = useLoaded(`club-matches:${addressName}`, () => loadClubMatches(addressName), attempt);
  const totalsFile = useLoaded(`squad-totals:${addressName}`, () => loadSquadTotals(addressName), attempt);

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
  // The squad's totals are waited for too, so the list does not grow under the reader. Without the file it shows none.
  if (!club || index.state === 'loading' || totalsFile.state === 'loading') {
    return <PageLoading />;
  }

  const lang = pageLanguage();
  const views = VIEWS.filter(v => club.views[v]);
  if (views.length === 0) return <div className="t5-wrap py-4 sm:py-6"><NoCurrentData /></div>;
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
  const rankIn = (v: string) => club.views[v]?.rank;
  const ranks = rankLines(rankIn, views.find(v => v !== 'overall' && v !== 'champions-league'), view, clubRankText);
  const totals = totalsFile.state === 'ready' && totalsFile.data.rulesVersion === (club.rulesVersion ?? null) ? totalsFile.data.views[view] ?? {} : {};
  const viewCode = leagueCodeOfView(view);
  const championsLeague = championsLeagueRecord(club.views['champions-league'] as unknown as ScoreEntry | undefined);

  return (
    <>
      <RulesNoteView rules={rulesVersionOfPageFile(club)} />
    <main className="t5-wrap py-5">
      {/* Breadcrumb */}
      <nav aria-label={t('playerPage.breadcrumb')} className="mb-4 text-sm text-gray-400">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {crumbSlug && (
            <li className="flex items-center gap-2">
              <Link to={addressPath(crumbSlug)} className="t5-name hover:text-white hover:underline">{t(`leagues.${crumbLeague}.name`)}</Link>
              <span aria-hidden="true">›</span>
            </li>
          )}
          <li aria-current="page" className="text-gray-200">{club.name}</li>
        </ol>
      </nav>

      <Hero>
        <HeroName tag={cat.leaderLabel} colour={colour} name={club.name} ranks={ranks} meta={homeLeague ? <LeagueBadge league={homeLeague} size={26} /> : undefined} foot={<Opponents entry={entry} colour={colour} />}>
          {(entry.form.length > 0 || championsLeague) && (
            <div className="mt-3">
              <ClubExtras
                entry={{ form: entry.form, championsLeague, clAdjustment: championsLeague && view === 'overall' ? adjustment ?? null : null }}
                lastFiveLabel={inChampionsLeague ? t('clubPage.lastFiveChampions') : t('clubPage.lastFive')}
              />
            </div>
          )}
          {views.length > 1 && (
            <div role="group" aria-label={t('playerPage.competitions.label')} className="mt-4 flex flex-wrap gap-2">
              {views.map(v => (
                <button key={v} type="button" aria-pressed={v === view} onClick={() => chooseView(v)} className="t5-pill">
                  {viewName(v)}
                  <span className="tabular-nums opacity-80">{formatScore(club.views[v].score)}</span>
                </button>
              ))}
            </div>
          )}
        </HeroName>
        <HeroScore score={entry.score}>
          {(badge || entry.fewMatches) && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StreakBadge badge={badge} colour={colour} />
              {entry.fewMatches && <FewMatchesMark subject="club" />}
            </div>
          )}
          {/* With a Champions League record the line in the name card already says the adjustment, as on the home page. */}
          {!championsLeague && typeof adjustment === 'number' && adjustment !== 0 && (
            <p className="mt-2 text-sm text-gray-300">
              {t('clubPage.includes', { value: `${adjustment > 0 ? '+' : '−'}${formatOneDecimal(lang, Math.abs(adjustment))}` })}
            </p>
          )}
          <LastMatch entry={{ score: entry.score, rank: entry.rank, change: entry.change }} club={club.name} matches={allMatches} />
          <p className="mt-4">
            <Link
              to={compareLink({ category: 'clubs', view, names: [addressName] })}
              aria-label={t('compare.buttonLabel', { name: club.name })}
              data-compare-button
              className="t5-btn-primary w-full"
            >
              {t('compare.button')}
            </Link>
          </p>
        </HeroScore>
      </Hero>

      {/* Why this score + This season */}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <WhyThisScore
          ingredients={entry.ingredients}
          list={view as ScoreList}
          colour={colour}
          noun={cat.noun}
          adjustment={view === 'overall' ? adjustment : undefined}
          v31={v31 ? { tabId: 'clubs', stats: entry.stats, ingredientMax: entry.ingredientMax } : undefined}
        />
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
      </div>

      {/* Season stats */}
      {v31
        ? <StatTiles keys={cardStatKeys('club', entry.stats)} label={key => statLabel('clubs', key)} short={key => statLabel('clubs', key, true)} stats={entry.stats} tabId="clubs" />
        : <StatTiles keys={CLUB_STAT_KEYS} label={key => t(`stats.${labelGroup}.${key}`)} short={key => (labelGroup === 'clubs' ? tryText(`statsShort.clubs.${key}`) : null)} stats={entry.stats} />}

      <div className="mb-4">
        {matchesFile.state === 'loading'
          ? <NoCurrentData loading />
          : matchesFile.state === 'ready'
            ? <MatchesTable category="club" matches={tableMatches} clubAddresses={clubAddresses} />
            : <p className={`${CARD} text-sm text-gray-300`}>{t('clubPage.matchesError')}</p>}
      </div>

      {/* The club's best in each role */}
      <section className="mb-4" aria-labelledby="best-heading">
        <h2 id="best-heading" className="text-display mb-3 t5-h2 text-white">{t('clubPage.best.heading', { club: club.name })}</h2>
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3 xl:grid-cols-4">
          {ROLES.map(role => {
            const tabId = TAB_OF_CATEGORY[role];
            const roleCat = CATEGORIES[tabId];
            const leader = entry.leaders[role];
            return (
              <li key={role} className="flex" data-best={role}>
                {leader ? (
                  <Link
                    to={{ pathname: entityPath('player', leader.addressName), search: roleLinkSearch(tabId) }}
                    className="flex w-full flex-col t5-card border-t-4 p-4 transition-colors hover:brightness-110 max-md:border-l-4 max-md:border-t max-md:px-3 max-md:py-2"
                    style={{ borderTopColor: roleCat.colour, borderLeftColor: roleCat.colour }}
                  >
                    <span className="mb-2 max-md:mb-0.5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest" style={{ color: roleCat.colour }}>
                      <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: roleCat.colour }} />
                      {roleCat.leaderLabel}
                    </span>
                    <span className="flex items-center gap-4 max-md:gap-3">
                      <span className="max-md:hidden"><ScoreRing score={leader.score} colour={roleCat.colour} gold={leader.rank === 1} size={64} /></span>
                      <span className="min-w-0">
                        <span className="block break-words font-semibold text-white underline-offset-2 hover:underline">{leader.name}</span>
                        <span className="mt-0.5 block text-xs text-gray-300">{rankText(leader.rank, roleCat.noun, view)}</span>
                      </span>
                      <span className={`text-display ml-auto shrink-0 text-3xl tabular-nums md:hidden ${leader.rank === 1 ? 'text-[#f4c95d]' : 'text-white'}`} data-best-score>
                        <span className="sr-only">{t('common.topScore')} </span>
                        {formatScore(leader.score)}
                      </span>
                    </span>
                    <dl className="mt-3 space-y-1 border-t border-[#2a2e35] pt-3 max-md:mt-1.5 max-md:flex max-md:flex-wrap max-md:gap-x-3 max-md:gap-y-0 max-md:space-y-0 max-md:pt-1.5">
                      {(v31 ? cardStatKeys(role, leader.stats) : STAT_KEYS[role]).map(key => (
                        <div key={key} className="flex items-baseline justify-between gap-2 text-sm max-md:justify-start max-md:gap-1 max-md:text-xs">
                          <dt className="text-gray-300">{v31 ? statLabel(tabId, key, true) : <PhoneLabel full={t(`stats.${tabId}.${key}`)} short={tryText(`statsShort.${tabId}.${key}`)} />}</dt>
                          <dd className="shrink-0 tabular-nums text-gray-100">{v31 ? statValueText(tabId, key, leader.stats[key]) : leader.stats[key] ?? '–'}</dd>
                        </div>
                      ))}
                    </dl>
                  </Link>
                ) : (
                  <div className="flex w-full flex-col t5-card border-t-4 p-4 max-md:border-l-4 max-md:border-t max-md:px-3 max-md:py-2" style={{ borderTopColor: roleCat.colour, borderLeftColor: roleCat.colour }}>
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

      <SquadSection entry={entry} view={view} totals={totals} v31={v31} />

      <Onward links={[
        { to: addressPath(viewCode ? LEAGUE_ADDRESSES.find(l => l.code === viewCode)!.slug : '', tabSlug('clubs', lang)), label: `${cat.label} ${viewCode ? t(`in.${viewCode}`) : t('in.europe')}` },
        { to: infoPath('howItWorks'), label: t('whyPanel.howLink') },
      ]} />

      <HowCalculatedText rules={rulesVersionOfPageFile(club)} id="clubs" inCompetition={view !== 'overall'} list={view as ScoreList} ingredients={entry.ingredients.length ? entry.ingredients : null} />
    </main>
    </>
  );
}
