import type { ReactNode } from 'react';
import { t } from '../../text/text.mjs';
import { NoCurrentData } from '../NoCurrentData';
import { CategoryTable } from '../top5/shared';
import { CATEGORIES, type CategoryData, type Top5League } from '../top5/top5Data';

/**
 * Every club of a competition: the first five rows, with a button for the rest, in the Top5 Score's order or the table's.
 * `actions`: the controls of the top five ("Compare the top 4"), which opens the table.
 */
export function ClubTableSection({ data, league, actions }: { data: CategoryData; league: Top5League; actions?: ReactNode }) {
  const name = t(`leagues.${league.id}.name`);
  return (
    <section className="t5-card mt-5 p-4 sm:p-6" aria-labelledby="club-table-heading" data-club-table>
      <h2 id="club-table-heading" className="text-display t5-h2 mb-3 text-white">{t('categoryView.leagueTable', { league: name })}</h2>
      {data.entries.length === 0
        // The room of five rows and their controls, while the file is on its way.
        ? <div className={data.loading ? 'min-h-[460px]' : undefined}><NoCurrentData loading={data.loading} /></div>
        : <><CategoryTable category={CATEGORIES.clubs} data={data} />{actions}</>}
    </section>
  );
}
