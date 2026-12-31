// The panel of the chosen podium entry: why the score is what it is (each part on 0 to 100, 50 typical), the season
// totals, and the ways on. Every number is the entry's own, from the scores file.
// Beside the stage (`compact`) it must be no taller than the stage, so it is packed tighter and leaves the season totals
// to the list underneath, which shows the same ones. A competition's clubs have no such list, but their figures are the
// values "Why this score" shows, so beside the stage only matches played is added (under the score), and a line for any
// figure that has no "Why" line. The league's name is left to the rank sentence there, to keep the panel short.
import { Link } from 'react-router';
import { compareLink } from '../../data/compare.mjs';
import { leagueIdForList, listFromEntryKey } from '../../services/scoresService';
import { whyValues } from '../../services/statText';
import { whyStatKey } from '../../data/statsV31.mjs';
import { EntityLink } from '../EntityLink';
import { HowItWorksLink } from '../HowItWorksLink';
import { LeagueBadge } from '../LeagueBadge';
import { OpponentsMeter, formatScore } from '../top5/charts';
import { ClubExtras } from '../top5/ClubExtras';
import { FewMatchesMark } from '../top5/FewMatchesMark';
import { IngredientBars, PerNinetyNote, signed } from '../top5/panels';
import { OpponentsInfo, formatCell } from '../top5/shared';
import { StreakBadge } from '../top5/StreakBadge';
import { statColumns, type Category, type Top5Entry } from '../top5/top5Data';
import { t } from '../../text/text.mjs';

export function HomePanel({ category, entries, index, compact }: { category: Category; entries: Top5Entry[]; index: number; compact: boolean }) {
  const entry = entries[index];
  const rank = entry.fileRank ?? index + 1;
  const club = category.id === 'clubs';
  const list = listFromEntryKey(entry.key);
  // The competition the list is about; null on the home page.
  const league = list ? leagueIdForList(list) : null;
  const rankSentence = club
    ? t(`clubPage.rank.${league ?? 'europe'}`, { rank })
    : !league ? t('playerPage.rank.europe', { rank, role: category.noun, inCompetition: t('in.europe') })
      : league === 'ucl' ? t('playerPage.rank.championsLeague', { rank, role: category.noun })
        : t('playerPage.rank.league', { rank, role: category.noun, inCompetition: t(`in.${league}`) });
  const ingredients = entry.ingredients ?? [];
  const { columns, rows, v31 } = statColumns(category, entries);
  const values = entry.statKeys ? whyValues(category.id, ingredients, list, entry.statBlock) : undefined;
  const max = entry.statKeys ? entry.ingredientMax : undefined;
  // A competition's clubs beside the stage: "Why this score" already shows their figures (an older file has none to show).
  const clubLine = compact && club && league !== null && values !== undefined;
  const totals = !compact || (club && league !== null && !clubLine);
  const whyKeys = new Set(ingredients.map(item => whyStatKey(item.key)));
  const clubFacts: string[] = [];
  let played: number | null = null;
  if (clubLine) columns.forEach((column, i) => {
    const value = rows[index][i];
    if (column.key === 'matchesPlayed') played = typeof value === 'number' ? value : null;
    else if (!whyKeys.has(column.key)) clubFacts.push(t('homeStage.clubFigure', { label: column.label, value: formatCell(category.id, column, value, v31) }));
  });
  const adjusted = typeof entry.clAdjustment === 'number';
  const kind = club ? 'club' : 'player';
  return (
    <div data-home-panel data-rank={rank} className={clubLine ? 't5-panel t5-panel-compact t5-panel-clubs' : compact ? 't5-panel t5-panel-compact' : 't5-panel'} aria-label={t('homeStage.panelLabel', { name: entry.name })} role="group">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-2xl font-semibold leading-tight text-[#f1f5f9]" data-panel-name>{entry.name}</h2>
          {!clubLine && (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-[#a9b5c6]">
              {entry.club !== entry.name && <EntityLink kind="club" addressName={entry.clubAddressName} className="min-w-0 break-words">{entry.club}</EntityLink>}
              <LeagueBadge league={entry.league} />
            </p>
          )}
          <p className="text-sm text-[#a9b5c6]">
            {rankSentence}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 empty:hidden">
            <StreakBadge badge={entry.badge} colour={category.colour} />
            {entry.fewMatches && <FewMatchesMark subject={kind} />}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-display text-[52px] leading-[0.9] text-[#f4c95d]" data-panel-score>{formatScore(entry.top5Score)}</div>
          <div className="mt-1 text-xs text-[#a9b5c6]">{t('common.topScore')}</div>
          {played !== null && <div className="mt-1 text-xs text-[#c3cedb]" data-panel-played>{t('homeStage.matchesPlayed', { count: played })}</div>}
        </div>
      </div>

      <div className={`t5-well px-3.5 ${compact ? 'mt-2 py-1.5' : 'mt-3 py-2.5'}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <p className="text-[13px] text-[#a9b5c6]">{t('common.opponentsFaced')}<OpponentsInfo /></p>
          <OpponentsMeter level={entry.opponentsFaced} colour={category.colour} />
        </div>
        {club && <div className={`empty:hidden ${compact ? 'mt-1' : 'mt-2'}`}><ClubExtras entry={entry} lastFiveLabel={t(league === 'ucl' ? 'clubExtras.lastFiveChampions' : 'clubExtras.lastFiveLeague')} /></div>}
      </div>

      <div className={`flex justify-between gap-3 text-[13px] text-[#a9b5c6] ${compact ? 'mb-1 mt-2.5' : 'mb-2 mt-4'}`}>
        <h3>{t('homeStage.why')}</h3>
        <span>{t('homeStage.typical')}</span>
      </div>
      {ingredients.length === 0
        ? <p className="text-sm text-[#94a3b8]">{t('common.noCurrentData')}</p>
        : <div className="t5-why"><IngredientBars ingredients={ingredients} list={list} colour={category.colour} max={max} values={values} /></div>}
      {/* A club with a Champions League record already shows the adjustment in that line above. */}
      {adjusted && !entry.championsLeague && (
        <p className={`flex items-baseline justify-between gap-3 text-sm text-[#c3cedb] ${compact ? 'mt-2' : 'mt-3'}`}>
          <span>{t('whyPanel.adjustment')}</span>
          <b className="tabular-nums">{signed(entry.clAdjustment as number)}</b>
        </p>
      )}

      {totals && (
        <>
        <h3 className={`border-t border-[#2a2e35] text-[13px] text-[#a9b5c6] ${compact ? 'mt-2 pt-1.5' : 'mt-4 pt-3'}`}>{t(club ? 'homeStage.totalsClubs' : 'homeStage.totals')}</h3>
          <dl className={compact ? 'mt-1 grid grid-cols-3 gap-x-3 gap-y-1' : 'mt-2 grid grid-cols-3 gap-x-3 gap-y-2'}>
            {columns.map((column, i) => (
              <div key={column.key} className="flex min-w-0 flex-col" data-panel-stat={column.key}>
                <dt className="grow text-[11px] leading-tight text-[#94a3b8]">{column.label}</dt>
                <dd className="text-display text-lg text-[#f1f5f9]">{formatCell(category.id, column, rows[index][i], v31)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {clubFacts.length > 0 && <p className="mt-2 text-[13px] text-[#c3cedb]" data-panel-club-line>{clubFacts.join(' · ')}</p>}
      {club
        ? <p className={`text-xs text-[#a9b5c6] ${compact ? 'mt-2' : 'mt-3'}`}>{t('homeStage.perMatch')}</p>
        : v31 && <PerNinetyNote />}

      <div className={`flex gap-2.5 ${compact ? 'mt-2.5' : 'mt-4'}`}>
        {entry.addressName && (
          <>
            <EntityLink kind={kind} addressName={entry.addressName} role={category.id} className="t5-btn-primary !inline-flex flex-[2_1_0] hover:no-underline">
              {t(club ? 'homeStage.openClub' : 'homeStage.openPlayer')}
            </EntityLink>
            <Link
              to={compareLink({ category: category.id, view: list ?? 'overall', names: [entry.addressName] })}
              aria-label={t('compare.buttonLabel', { name: entry.name })}
              data-panel-compare
              className="t5-btn flex-[1_1_0]"
            >
              {t('compare.button')}
            </Link>
          </>
        )}
      </div>
      <p className={`text-center text-sm text-[#c3cedb] ${compact ? 'mt-1' : 'mt-2'}`}><HowItWorksLink /></p>
    </div>
  );
}
