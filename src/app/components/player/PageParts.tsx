import { leagueCodeOfView } from '../../data/playerPage.mjs';
import type { ScoreChange } from '../../services/scoresService';
import { opponentsFacedOf, type Ingredient, type ScoreList } from '../../services/scoresService';
import { formatDayMonth, formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { HowItWorksLink } from '../HowItWorksLink';
import { PhoneLabel } from '../PhoneLabel';
import { OpponentsMeter } from '../top5/charts';
import { IngredientBars, PerNinetyNote, signed } from '../top5/panels';
import { OpponentsInfo, formatStatGrouped } from '../top5/shared';
import { statValueText, whyValues } from '../../services/statText';

// Parts the player page and the club page share, so the two pages stay alike.

export const CARD = 'rounded-xl border border-[#2a2c33] bg-[#16181d] p-4';

/** The name of a competition view: "All competitions", or the league's name. */
export function viewName(view: string): string {
  const code = leagueCodeOfView(view);
  return code ? t(`leagues.${code}.name`) : t('playerPage.competitions.all');
}

/** "No. 3 striker in Europe", "No. 3 club in Serie A", "No. 3 club in the Champions League". */
export function rankText(rank: number, roleNoun: string, view: string): string {
  const code = leagueCodeOfView(view);
  if (!code) return t('playerPage.rank.europe', { rank, role: roleNoun, inCompetition: t('in.europe') });
  if (code === 'ucl') return t('playerPage.rank.championsLeague', { rank, role: roleNoun });
  return t('playerPage.rank.league', { rank, role: roleNoun, inCompetition: t(`in.${code}`) });
}

/** The same line for a club. It has its own sentences because Spanish says "N.º 1 entre los clubes de Europa". */
export function clubRankText(rank: number, view: string): string {
  return t(`clubPage.rank.${leagueCodeOfView(view) ?? 'europe'}`, { rank });
}

/**
 * The season stats, one tile each. Under rules v3.1 (`tabId` given) there are as many tiles as the file's block gives,
 * each written by its key; otherwise the five stats of older files, as before.
 */
export function StatTiles({ keys, label, short, stats, tabId }: { keys: string[]; label: (key: string) => string; /** The phone form of a label (Spanish only; see PhoneLabel). */ short?: (key: string) => string | null; stats: Record<string, string | number | null>; tabId?: string }) {
  return (
    <section aria-labelledby="stats-heading" className="mb-4">
      <h2 id="stats-heading" className="sr-only">{t('playerPage.stats.heading')}</h2>
      <dl className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${tabId && keys.length >= 6 ? 'lg:grid-cols-6' : 'lg:grid-cols-5'}`}>
        {keys.map(key => (
          <div key={key} className={`${CARD} min-w-0`}>
            <dt className="text-[11px] leading-tight text-gray-400"><PhoneLabel full={label(key)} short={short?.(key)} /></dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-white">{tabId ? statValueText(tabId, key, stats[key] ?? null, true) : formatStatGrouped(stats[key] ?? null)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** "Why this score": the ingredient bars, then (clubs) the Champions League adjustment, then "Opponents faced". */
export function WhyThisScore({ ingredients, list, colour, noun, opponents, adjustment, v31 }: {
  ingredients: Ingredient[];
  list: ScoreList;
  colour: string;
  noun: string;
  opponents: { opponentsFaced?: string; opponentsFacedCode?: string };
  /** Champions League points added or taken away; leave out for a page that has none. */
  adjustment?: number | null;
  /** Rules v3.1 only: the entry's stats block, its scale and its category, for the real values and the scale. */
  v31?: { tabId: string; stats: Record<string, string | number | null>; ingredientMax?: number };
}) {
  const hasAdjustment = adjustment !== null && adjustment !== undefined;
  const max = v31?.ingredientMax;
  const values = v31 ? whyValues(v31.tabId, ingredients, list, v31.stats) : undefined;
  return (
    <section className={`${CARD} min-w-0`} aria-labelledby="why-heading">
      <h2 id="why-heading" className="text-display mb-3 text-base text-white">{t('playerPage.why.heading')}</h2>
      {ingredients.length === 0 ? (
        <p className="text-sm text-gray-400">{t('common.noCurrentData')}</p>
      ) : (
        <>
          <IngredientBars ingredients={ingredients} list={list} colour={colour} max={max} values={values} />
          {v31 && v31.tabId !== 'clubs' && <PerNinetyNote />}
        </>
      )}
      {hasAdjustment && (
        <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-[#2a2c33] pt-3 text-sm">
          <span className="text-gray-100">{t('whyPanel.adjustment')}</span>
          <span className="font-bold tabular-nums text-white">{signed(adjustment)}</span>
        </p>
      )}
      <p className="mt-3 text-xs text-gray-400">
        {t(hasAdjustment ? 'whyPanel.noteWithAdjustment' : 'whyPanel.note', { noun })}
      </p>
      <p className="mt-3 text-sm text-gray-300"><HowItWorksLink /></p>
      <div className="mt-4 border-t border-[#2a2c33] pt-3">
        <p className="mb-1 text-[11px] text-gray-400">{t('common.opponentsFaced')}<OpponentsInfo largeTarget /></p>
        <OpponentsMeter level={opponentsFacedOf(opponents)} colour={colour} />
      </div>
    </section>
  );
}

/** "Roma 0–0 Sporting CP · Champions League · 8 Dec" then the score and rank change. */
export function LastMatch({ entry, club, matches }: {
  entry: { score: number; rank: number; change?: ScoreChange | null };
  club: string;
  matches: { kickoff: string; competition: string }[] | null;
}) {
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
