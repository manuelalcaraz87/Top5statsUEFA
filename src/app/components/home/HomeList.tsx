// From 768 px, the top five as a list under the stage: each with its Top5 Score, its movement, the season stats the file gives and
// Compare; then the controls below. A phone shows only those controls, under its five stacked rows: each row's season
// totals and Compare are in the panel it opens.
import { Link } from 'react-router';
import { addressPath, LEAGUE_ADDRESSES, tabSlug } from '../../data/addresses.mjs';
import { compareLink } from '../../data/compare.mjs';
import { EntityLink } from '../EntityLink';
import { NoCurrentData } from '../NoCurrentData';
import { formatScore } from '../top5/charts';
import { OpponentsMeter } from '../top5/charts';
import { ClubExtras } from '../top5/ClubExtras';
import { FewMatchesMark } from '../top5/FewMatchesMark';
import { StreakBadge } from '../top5/StreakBadge';
import { listFromEntryKey } from '../../services/scoresService';
import type { LeagueStage } from './HomeRanking';
import { COMPARE_LINK } from '../top5/RankedCards';
import { RankMarker, formatCell } from '../top5/shared';
import { TopList } from '../top5/TopList';
import { statColumns, type Category, type CategoryData } from '../top5/top5Data';
import { t } from '../../text/text.mjs';

export function HomeList({ category, data, stage }: { category: Category; data: CategoryData; stage?: LeagueStage }) {
  const { entries, loading, fullEntries } = data;
  const club = category.id === 'clubs';
  const { columns, rows, v31 } = statColumns(category, entries);
  const title = t('categoryView.title', { category: category.label });
  return (
    <section className="t5-card t5-list mt-5" aria-label={title} data-home-list>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-display t5-h2 text-white">{title}</h2>
        <p className="text-[13px] text-[#a9b5c6]">{t(club ? 'homeStage.listNoteClubs' : 'homeStage.listNote')}</p>
      </div>

      {entries.length === 0 ? (
        <div className="t5-list-room mt-3"><NoCurrentData loading={loading} /></div>
      ) : (
        <div className="mt-3" style={{ ['--stats' as string]: columns.length }}>
          <div className="t5-list-grid t5-list-head" aria-hidden="true">
            <span>{t('table.rank')}</span>
            <span>{t(club ? 'table.name' : 'topList.player')}</span>
            <span>{t('common.topScore')}</span>
            <span className="t5-list-stats">{columns.map(column => <span key={column.key}>{column.label}</span>)}</span>
            <span />
          </div>
          <ol>
            {entries.map((entry, index) => {
              const rank = entry.fileRank ?? index + 1;
              return (
                <li key={entry.key} className="t5-list-grid t5-list-row" data-home-list-row>
                  <span className="t5-list-rank relative self-center">
                    <span className="sr-only">{t('rankedCards.rankLabel', { rank })}</span>
                    <span aria-hidden="true" className={`text-display text-xl ${rank === 1 ? 'text-[#f4c95d]' : 'text-[#a9b5c6]'}`}>{rank}</span>
                    <RankMarker entry={entry} category={category} rank={rank} />
                  </span>
                  <span className="min-w-0">
                    <EntityLink kind={club ? 'club' : 'player'} addressName={entry.addressName} role={category.id} className="break-words font-semibold text-white">{entry.name}</EntityLink>
                    {entry.club !== entry.name && (
                      <span className="block text-[13px] text-[#a9b5c6]"><EntityLink kind="club" addressName={entry.clubAddressName} className="break-words">{entry.club}</EntityLink></span>
                    )}
                    {entry.fewMatches && <FewMatchesMark subject={club ? 'club' : 'player'} />}
                    {/* A competition's page shows these for all five at once; the home page shows them in the panel. */}
                    {stage && (
                      <span className="mt-1 flex flex-col items-start gap-1" data-list-extras>
                        <StreakBadge badge={entry.badge} colour={category.colour} />
                        {entry.opponentsFaced && (
                          <span className="flex flex-wrap items-center gap-x-2 text-[12px] text-[#a9b5c6]">
                            {t('common.opponentsFaced')}
                            <OpponentsMeter level={entry.opponentsFaced} colour={category.colour} />
                          </span>
                        )}
                        {club && <ClubExtras entry={entry} lastFiveLabel={t(stage.league.id === 'ucl' ? 'clubExtras.lastFiveChampions' : 'clubExtras.lastFiveLeague')} />}
                      </span>
                    )}
                  </span>
                  <span className={`text-display text-2xl ${rank === 1 ? 'text-[#f4c95d]' : 'text-[#f1f5f9]'}`}>
                    <span className="sr-only">{t('common.topScore')} </span>
                    {formatScore(entry.top5Score)}
                  </span>
                  <dl className="t5-list-stats">
                    {columns.map((column, i) => (
                      <div key={column.key} className="flex min-w-0 flex-col">
                        <dt className="t5-list-label">{column.label}</dt>
                        <dd className="text-display text-lg text-[#f1f5f9]">{formatCell(category.id, column, rows[index][i], v31)}</dd>
                      </div>
                    ))}
                  </dl>
                  <span className="t5-list-compare">
                    {entry.addressName && (
                      <Link to={compareLink({ category: category.id, view: listFromEntryKey(entry.key) ?? 'overall', names: [entry.addressName] })} aria-label={t('compare.buttonLabel', { name: entry.name })} data-compare-button className={COMPARE_LINK}>
                        {t('compare.button')}
                      </Link>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <HomeActions category={category} data={data} stage={stage} />
    </section>
  );
}

/** "Show top 20" (players), "Compare the top 4" and the way to the category's page. */
export function HomeActions({ category, data, stage }: { category: Category; data: CategoryData; stage?: LeagueStage }) {
  const { entries, fullEntries } = data;
  const comparable = entries.filter(e => e.addressName).slice(0, 4);
  const view = (entries[0] && listFromEntryKey(entries[0].key)) || 'overall';
  const slug = LEAGUE_ADDRESSES.find(l => l.code === stage?.league.id)?.slug ?? '';
  return (
    <div data-home-actions>
      {fullEntries && <TopList key={category.id} category={category} entries={fullEntries} compareView={view} />}
      <div className="mt-3 flex flex-wrap gap-2.5">
        {comparable.length >= 2 && (
          <Link to={compareLink({ category: category.id, view, names: comparable.map(e => e.addressName as string) })} aria-label={t('compare.theseLabel', { number: comparable.length })} data-compare-these className="t5-btn flex-[1_1_200px]">
            {t('compare.these', { number: comparable.length })}
          </Link>
        )}
        {/* On a category's own page there is nowhere further to go. */}
        {!stage?.page && (
          <Link to={addressPath(slug, tabSlug(category.id))} data-category-page className="t5-btn flex-[1_1_200px]">
            {t('homeStage.categoryPage', { category: category.label.toLowerCase() })}
          </Link>
        )}
      </div>
    </div>
  );
}
