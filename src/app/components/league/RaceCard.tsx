import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { RACE_TOP } from '../../data/leagueExtras.mjs';
import { t } from '../../text/text.mjs';
import type { ScoreList } from '../../services/scoresService';
import { seriesStyle, LineSample } from '../compare/series';
import { NoCurrentData } from '../NoCurrentData';
import { CATEGORIES, type CategoryData, type CategoryId } from '../top5/top5Data';

// The season race's card: its heading, its line that says what it shows, the legend with the names (known with the list)
// and a box of fixed height for the chart, so nothing moves when the five page files arrive. The chart's code and those
// files are asked for only when the card comes near the screen.

const RaceChart = lazy(() => import('./RaceChart').then(m => ({ default: m.RaceChart })));

/** True once the element has come within a screen of the window. */
function useNear() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) setNear(true); }, { rootMargin: '600px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [near]);
  return { ref, near };
}

export function RaceCard({ data, category: id, view }: { data: CategoryData; category: CategoryId; view: ScoreList }) {
  const { ref, near } = useNear();
  const category = CATEGORIES[id];
  // A league's club rows are in table order: the race is for the top five by Top5 Score.
  const entries = id === 'clubs'
    ? [...data.entries].filter(e => e.fileRank !== null && e.fileRank !== undefined).sort((a, b) => (a.fileRank as number) - (b.fileRank as number)).slice(0, RACE_TOP)
    : data.entries.slice(0, RACE_TOP);
  const noun = category.label.toLowerCase();

  return (
    <section ref={ref} className="t5-card min-w-0 flex-[999_1_560px] p-4 sm:p-6" aria-labelledby="race-heading" data-race data-category={id}>
      <h2 id="race-heading" className="text-display t5-h2 text-white">{t('race.heading')}</h2>
      <p className="mt-1 text-sm text-[#c3cedb]">{t('race.note', { category: noun })}</p>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#f1f5f9]" data-race-legend>
        {entries.map((entry, i) => (
          <li key={entry.key} className="inline-flex min-w-0 items-center gap-2">
            <LineSample style={seriesStyle(i)} />
            <span className="min-w-0 break-words">{entry.name}</span>
          </li>
        ))}
      </ul>
      {/* Room for the key of the two dashed lines, the 270 px drawing and the note under it. */}
      <div className="mt-3 min-h-[380px] sm:min-h-[340px]" data-race-room>
        {near
          ? (
            <Suspense fallback={<NoCurrentData loading compact />}>
              <RaceChart entries={entries} category={id} view={view} />
            </Suspense>
          )
          : <NoCurrentData loading compact />}
      </div>
    </section>
  );
}
