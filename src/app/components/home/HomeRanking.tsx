// The home page's ranking (design-reference/home-and-leagues.html): the podium stage with its category buttons, the
// panel of the chosen entry beside it and the top-five list below. On a phone the panel opens under the chosen entry and
// the list's controls follow the five rows.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { STAGE_CATEGORIES } from '../../data/podium.mjs';
import { NoCurrentData } from '../NoCurrentData';
import { LastUpdated } from '../top5/shared';
import { withAlpha } from '../top5/categoryColours';
import { CATEGORIES, homeClubsCategory, type CategoryData, type CategoryId } from '../top5/top5Data';
import { HomeActions, HomeList } from './HomeList';
import { HomePanel } from './HomePanel';
import { PodiumBlocks, PodiumStack } from './Podium';
import { useIsBeside, useIsPhone } from './useIsPhone';
import { t } from '../../text/text.mjs';

export function HomeRanking({ data }: { data: Record<CategoryId, CategoryData> }) {
  const [id, setId] = useState<CategoryId>(STAGE_CATEGORIES[0]);
  const [chosen, setChosen] = useState(0);
  const phone = useIsPhone();
  const beside = useIsBeside();
  const category = id === 'clubs' ? homeClubsCategory() : CATEGORIES[id];
  const { entries, loading, lastUpdated } = data[id];
  const index = chosen < entries.length ? chosen : 0;

  // On a phone the panel moves to the chosen entry, which changes the height above it: the tapped button stays where it was.
  const held = useRef<{ button: HTMLElement; top: number } | null>(null);
  const choose = (next: number, button: HTMLElement) => {
    held.current = { button, top: button.getBoundingClientRect().top };
    setChosen(next);
  };
  useLayoutEffect(() => {
    const was = held.current;
    held.current = null;
    if (!was) return;
    const moved = was.button.getBoundingClientRect().top - was.top;
    if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: 'instant' });
  }, [chosen]);

  const panel = entries.length > 0
    ? <HomePanel key={`${id}-${index}`} category={category} entries={entries} index={index} compact={beside} />
    : null;
  const props = { category, entries, chosen: index, onChoose: choose };

  return (
    <div style={{ '--cat': category.colour } as CSSProperties}>
      <section className="flex flex-wrap items-stretch gap-5" data-stage-row>
        <div className="t5-card t5-card-stage t5-stage" style={{ '--glow': withAlpha(category.colour, 0.24) } as CSSProperties} data-stage data-category={id}>
          <div className="px-3.5 pt-5 sm:px-7 sm:pt-7">
            <h1 className="text-display t5-title text-white">{t('topTab.bestInEurope')}</h1>
            <p className="mt-2 text-sm text-[#c3cedb]">{t('topTab.leadersBlurb')}</p>
            <div className="mt-1 min-h-8"><LastUpdated time={lastUpdated} /></div>
            <div role="group" aria-label={t('homeStage.categories')} className="mt-4 flex flex-wrap gap-x-1.5 gap-y-2 sm:gap-2">
              {STAGE_CATEGORIES.map(key => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === id}
                  data-category-key={key}
                  onClick={() => { setId(key); setChosen(0); }}
                  className="t5-key text-display"
                  style={{ '--key': CATEGORIES[key].colour } as CSSProperties}
                >
                  {t(`tabs.${key}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="t5-stage-floor">
            {entries.length === 0
              ? <div className="t5-stage-empty"><NoCurrentData loading={loading} announce /></div>
              : phone ? (
                <>
                  <PodiumStack {...props} panel={panel} />
                  <div className="border-t border-[#2a2e35] px-3.5 pb-4 pt-1"><HomeActions category={category} data={data[id]} /></div>
                </>
              ) : <PodiumBlocks {...props} />}
          </div>
        </div>
        {!phone && (
          <aside className="t5-card t5-card-stage t5-side" aria-live="polite">
            {panel ?? <NoCurrentData loading={loading} />}
          </aside>
        )}
      </section>
      {!phone && <HomeList category={category} data={data[id]} />}
    </div>
  );
}
