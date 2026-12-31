import type { CSSProperties } from 'react';
import { NoCurrentData } from '../NoCurrentData';
import { RankedCards } from './RankedCards';
import { TopList } from './TopList';
import { HowCalculated, LastUpdated } from './shared';
import { withAlpha } from './categoryColours';
import { homeClubsCategory, type Category, type CategoryData } from './top5Data';
import { t } from '../../text/text.mjs';

// One category page of the home page (all five leagues): the colour-tinted header band, then the ranked cards with
// their charts, then "How this score is calculated". A competition's pages are components/LeaguePage.tsx.
export function CategoryView({ category: baseCategory, data }: { category: Category; data: CategoryData }) {
  const { entries, loading, lastUpdated } = data;
  // The five club stats are league numbers here, so they are labelled that way.
  const category = baseCategory.id === 'clubs' ? homeClubsCategory() : baseCategory;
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
          <h1 className="text-display t5-title text-white">{t('categoryView.title', { category: category.label })}</h1>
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
      ) : (
        <>
          <RankedCards category={category} entries={entries} />
          {data.fullEntries && <TopList category={category} entries={data.fullEntries} compareView="overall" />}
        </>
      )}

      <HowCalculated id={category.id} inCompetition={false} />
    </div>
  );
}
