// The home page's ranking (design-reference/home-and-leagues.html): the podium stage with its category buttons, the
// panel of the chosen entry beside it and the top-five list below. On a phone the panel opens under the chosen entry and
// the list's controls follow the five rows. A competition's clubs have no list here: the club table below opens on the
// same five, and takes the list's controls (LeaguePage).
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { addressPath, LEAGUE_ADDRESSES, tabSlug } from '../../data/addresses.mjs';
import { TOP_CLUBS, top5Rows } from '../../data/clubTable.mjs';
import { STAGE_CATEGORIES } from '../../data/podium.mjs';
import { NoCurrentData } from '../NoCurrentData';
import { LastUpdated } from '../top5/shared';
import { withAlpha } from '../top5/categoryColours';
import { CATEGORIES, homeClubsCategory, type CategoryData, type CategoryId, type Top5League } from '../top5/top5Data';
import { NEUTRAL_COLOUR } from '../top5/categoryColours';
import { HomeActions, HomeList } from './HomeList';
import { HomePanel } from './HomePanel';
import { PodiumBlocks, PodiumStack } from './Podium';
import { useIsBeside, useIsPhone } from './useIsPhone';
import { t } from '../../text/text.mjs';

/** A league's page: the same stage for that competition's top five. */
export interface LeagueStage {
  league: Top5League;
  /** The category shown. */
  id: CategoryId;
  /** A category page: its address chooses the category, so the buttons are links between the category pages. */
  page: boolean;
  onCategory: (id: CategoryId) => void;
}

/**
 * The top five of a league's clubs by Top5 Score: the league page's club rows are in table order. Without the scores file
 * those rows come from the live table alone and have no score, so there is no top five to show.
 */
export function topClubs(data: CategoryData): CategoryData {
  return { ...data, entries: top5Rows(data.entries.filter(e => e.top5Score !== null)).slice(0, TOP_CLUBS).map(row => row.entry) };
}

const CATEGORY_PAGES: CategoryId[] = ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'];

export function HomeRanking({ data, stage }: { data: Record<CategoryId, CategoryData>; stage?: LeagueStage }) {
  const [own, setOwn] = useState<CategoryId>(STAGE_CATEGORIES[0]);
  const id = stage ? stage.id : own;
  const league = stage?.league;
  // The chosen entry belongs to its category: another category starts again at its first.
  const [pick, setPick] = useState<{ id: CategoryId; index: number }>({ id, index: 0 });
  const chosen = pick.id === id ? pick.index : 0;
  const phone = useIsPhone();
  const beside = useIsBeside();
  const category = id === 'clubs' && !league ? homeClubsCategory() : CATEGORIES[id];
  const shown = id === 'clubs' && league ? topClubs(data.clubs) : data[id];
  const { entries, loading, lastUpdated } = shown;
  const listed = !(league && id === 'clubs');
  const index = chosen < entries.length ? chosen : 0;
  const slug = LEAGUE_ADDRESSES.find(l => l.code === league?.id)?.slug ?? '';
  // Champions League: one line says what the mark means, when the file marks anyone. Its room is held while the file is on its
  // way, and kept when it cannot be loaded, so nothing under it moves.
  const marked = Object.values(data).some(d => (d.fullEntries ?? d.entries).some(e => e.fewMatches));
  const fewLine = league?.id === 'ucl' && (marked || loading || data.strikers.entries.length === 0);

  // On a phone the panel moves to the chosen entry, which changes the height above it: the tapped button stays where it was.
  const held = useRef<{ button: HTMLElement; top: number } | null>(null);
  const choose = (next: number, button: HTMLElement) => {
    held.current = { button, top: button.getBoundingClientRect().top };
    setPick({ id, index: next });
  };
  useLayoutEffect(() => {
    const was = held.current;
    held.current = null;
    if (!was) return;
    const moved = was.button.getBoundingClientRect().top - was.top;
    if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: 'instant' });
  }, [pick]);

  const panel = entries.length > 0
    ? <HomePanel key={`${id}-${index}`} category={category} entries={entries} index={index} compact={beside} />
    : null;
  const props = { category, entries, chosen: index, onChoose: choose };

  return (
    <div style={{ '--cat': category.colour } as CSSProperties}>
      <section className="flex flex-wrap items-stretch gap-5" data-stage-row data-clubs-row={listed ? undefined : true}>
        <div className="t5-card t5-card-stage t5-stage" style={{ '--glow': withAlpha(category.colour, 0.24) } as CSSProperties} data-stage data-category={id}>
          <div className="px-3.5 pt-5 sm:px-7 sm:pt-7">
            <h1 className="text-display t5-title text-white">{league ? t(`leaguePage.title.${league.id}`) : t('topTab.bestInEurope')}</h1>
            {!league && <p className="mt-2 text-sm text-[#c3cedb]">{t('topTab.leadersBlurb')}</p>}
            {fewLine && <p className={`mt-2 text-sm text-[#c3cedb] ${marked ? '' : 'invisible'}`} data-few-line>{t('leaguePage.fewMatches')}</p>}
            <div className="mt-1 min-h-8"><LastUpdated time={lastUpdated} /></div>
            {stage?.page ? (
              <nav aria-label={t('homeStage.categories')} className="mt-4 flex flex-wrap gap-x-1.5 gap-y-2 sm:gap-2">
                {(['top5', ...STAGE_CATEGORIES] as const).map(key => (
                  <Link
                    key={key}
                    to={addressPath(slug, tabSlug(key))}
                    aria-current={key === id ? 'page' : undefined}
                    data-category-key={key}
                    className="t5-key text-display"
                    style={{ '--key': key === 'top5' ? NEUTRAL_COLOUR : CATEGORIES[key].colour } as CSSProperties}
                  >
                    {t(`tabs.${key}`)}
                  </Link>
                ))}
              </nav>
            ) : (
              <div role="group" aria-label={t('homeStage.categories')} className="mt-4 flex flex-wrap gap-x-1.5 gap-y-2 sm:gap-2">
                {STAGE_CATEGORIES.map(key => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={key === id}
                    data-category-key={key}
                    onClick={() => { if (stage) stage.onCategory(key); else setOwn(key); setPick({ id: key, index: 0 }); }}
                    className="t5-key text-display"
                    style={{ '--key': CATEGORIES[key].colour } as CSSProperties}
                  >
                    {t(`tabs.${key}`)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="t5-stage-floor">
            {entries.length === 0
              ? <div className="t5-stage-empty"><NoCurrentData loading={loading} announce /></div>
              : phone ? (
                <>
                  <PodiumStack {...props} panel={panel} />
                  {listed && <div className="border-t border-[#2a2e35] px-3.5 pb-4 pt-1"><HomeActions category={category} data={shown} stage={stage} /></div>}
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
      {/* A competition's own page: a plain link to each of its five category pages (the buttons above only switch the stage). */}
      {stage && !stage.page && (
        <nav aria-label={t('homeStage.categoryPages')} data-category-pages className="mt-3 flex flex-wrap items-center gap-x-4 text-sm text-[#c3cedb]">
          <span aria-hidden="true">{t('homeStage.categoryPages')}</span>
          <ul className="flex flex-wrap items-center gap-x-4">
            {CATEGORY_PAGES.map(key => (
              <li key={key}>
                <Link to={addressPath(slug, tabSlug(key))} className="inline-flex items-center py-1 underline underline-offset-4 max-md:min-h-11 max-md:min-w-11">{t(`tabs.${key}`)}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {!phone && listed && <HomeList category={category} data={shown} stage={stage} />}
    </div>
  );
}
