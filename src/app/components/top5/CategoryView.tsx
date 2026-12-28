import type { CSSProperties } from 'react';
import { NoCurrentData } from '../NoCurrentData';
import { RankedCards } from './RankedCards';
import { TopList } from './TopList';
import { Disclosure } from './Disclosure';
import { CategoryTable, HowCalculated, LastUpdated } from './shared';
import { withAlpha } from './categoryColours';
import { homeClubsCategory, type Category, type CategoryData } from './top5Data';
import { listForLeague } from '../../services/scoresService';
import { t } from '../../text/text.mjs';
import { TOP_CLUBS, clubsView, top5Rows } from '../../data/clubTable.mjs';

/**
 * Clubs tab of a competition page: the top five clubs as ranked cards (with the
 * "Why this club scores" panel), then one button that opens and closes the full
 * sortable table in place. Closed at first. With five clubs or fewer there are
 * only the cards and no button.
 */
function LeagueClubs({ category, data, lastFiveLabel, compareView }: { category: Category; data: CategoryData; lastFiveLabel: string; compareView: string }) {
  const all = data.entries;
  const view = clubsView(all.length, false);
  const top = top5Rows(all).slice(0, TOP_CLUBS).map(row => row.entry);
  return (
    <div>
      <RankedCards category={category} entries={top} lastFiveLabel={lastFiveLabel} compareView={compareView} />
      {/* The table is always in the page, closed; it is not made only when the button is pressed. */}
      {view.button && (
        <Disclosure name="clubs-table" label={open => t(clubsView(all.length, open).labelKey, { count: all.length })}>
          <CategoryTable category={category} data={data} />
        </Disclosure>
      )}
    </div>
  );
}

// One category tab: the colour-tinted header band, then the ranked cards with
// their charts (or, for the Clubs table on a league page, the compact table),
// then "How this score is calculated".
export function CategoryView({ category: baseCategory, data, title }: {
  category: Category;
  data: CategoryData;
  /** Heading in the band; defaults to "Top 5" and the category. */
  title?: string;
}) {
  const { entries, loading, lastUpdated, league } = data;
  // On the home page the five club stats are league numbers, so they are labelled that way.
  const category = baseCategory.id === 'clubs' && !league ? homeClubsCategory() : baseCategory;
  const Heading = league ? 'h2' : 'h1';
  const showTable = Boolean(league) && category.id === 'clubs';
  // The competition the list is about, for the Compare links ("overall" on the home page).
  const compareView = listForLeague(league?.id);
  return (
    <div>
      <div
        className="t5-card t5-card-stage t5-glow mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-4 py-4 sm:px-6"
        style={{ '--glow': withAlpha(category.colour, 0.2), borderColor: withAlpha(category.colour, 0.35) } as CSSProperties}
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-widest" style={{ color: category.colour }}>
            {category.label}
          </p>
          {/* The home page has no other heading; a competition's page already has its own h1 (the competition's name). */}
          <Heading className="text-display t5-title text-white">{title ?? t('categoryView.title', { category: category.label })}</Heading>
        </div>
        <LastUpdated time={lastUpdated} />
      </div>

      {entries.length === 0 ? (
        // While the scores file is on its way the list's room is held: these heights are a little under what the list and its
        // "How this score is calculated" box take at each width (phone, tablet, desktop), so they are never taller than the real thing.
        // Once the file has answered, "no data" takes only its own box.
        <div className={loading ? 'min-h-[3200px] sm:min-h-[2400px] lg:min-h-[1600px]' : undefined}>
          <NoCurrentData loading={loading} announce />
        </div>
      ) : showTable ? (
        <LeagueClubs category={category} data={data} lastFiveLabel={league?.id === 'ucl' ? t('clubExtras.lastFiveChampions') : t('clubExtras.lastFiveLeague')} compareView={compareView} />
      ) : (
        <>
          <RankedCards category={category} entries={entries} lastFiveLabel={league?.id === 'ucl' ? t('clubExtras.lastFiveChampions') : t('clubExtras.lastFiveLeague')} compareView={compareView} />
          {data.fullEntries && <TopList category={category} entries={data.fullEntries} compareView={compareView} />}
        </>
      )}

      {league && category.id !== 'clubs' && entries.length > 0 && (
        <p className="mt-3 text-xs text-gray-400">
          {t('categoryView.playerScoreNote')}
        </p>
      )}

      <HowCalculated id={category.id} inCompetition={Boolean(league)} leagueId={league?.id} />
    </div>
  );
}
