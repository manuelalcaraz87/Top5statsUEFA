import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Link } from 'react-router';
import { compareLink } from '../../data/compare.mjs';
import { EntityLink } from '../EntityLink';
import { PhoneLabel } from '../PhoneLabel';
import { LeagueBadge } from '../LeagueBadge';
import { OpponentsMeter, ScoreRing, ThinBar, statBarFractions } from './charts';
import { WherePanel, WhyPanel } from './panels';
import { OpponentsInfo, RankMarker, formatCell } from './shared';
import { StreakBadge } from './StreakBadge';
import { ClubExtras } from './ClubExtras';
import { statColumns, type Category, type Top5Entry } from './top5Data';
import { pageLanguage, t } from '../../text/text.mjs';
import { clickChoosesCard } from '../../data/cardClick.mjs';

// The ranked cards for a category, with the two side panels beside them (below
// them on a phone). Choosing a card (click, or Enter / Space on its name)
// switches "Why this score" to that card. The first card is chosen at first.

// The side panels stay in view while the cards scroll, but only while they fit
// on the screen. Taller than that, they scroll with the page so no row is hidden.
function useFitsOnScreen() {
  const ref = useRef<HTMLElement>(null);
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setFits(el.offsetHeight + 32 <= window.innerHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  return { ref, fits };
}

export const COMPARE_LINK = 'inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#3a3d46] px-3 text-xs font-semibold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:min-h-0 sm:py-1';

/** `compareView` is the competition being listed ("overall" or a league's view); the Compare links open the compare page on it. */
export function RankedCards({ category, entries, lastFiveLabel = t('clubExtras.lastFiveLeague'), compareView = 'overall' }: { category: Category; entries: Top5Entry[]; lastFiveLabel?: string; compareView?: string }) {
  // "Compare these": the top four of the list that have a page of their own.
  const comparable = entries.filter(e => e.addressName).slice(0, 4);
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const chosenIndex = Math.max(0, entries.findIndex(e => e.key === chosenKey));
  const { columns, rows, v31 } = statColumns(category, entries);
  const fractions = statBarFractions(rows, columns.map(c => c.lowerIsBetter));
  const { colour } = category;
  const aside = useFitsOnScreen();
  // Spanish stat names are longer, so a phone shows two to a row instead of three.
  // This is the only layout choice made by language.
  const phoneColumns = pageLanguage() === 'es' ? 'grid-cols-2' : 'grid-cols-3';
  // On a wide screen the stats share one row, however many the file gives (five under older rules, six under v3.1).
  // With six stats or more the columns are narrower and the name column gives up some width, so a card stays one row
  // on a wide screen. This depends only on the width and the number of stats, never on the rules or the language.
  const many = columns.length >= 6;
  const wideColumns = many ? 'sm:grid-cols-3 md:grid-cols-6 xl:gap-x-2' : 'sm:grid-cols-5';
  const rowColumns = many
    ? 'xl:grid-cols-[auto_minmax(0,1.15fr)_auto_minmax(0,3.85fr)_80px] xl:gap-x-2'
    : 'xl:grid-cols-[auto_minmax(0,1.2fr)_auto_minmax(0,3.4fr)_110px] xl:gap-x-5';
  // On a wide screen everything shares one row. The last column is as wide as
  // "Opponents faced" on one line; a longer wording wraps inside it.

  const faced = t('common.opponentsFaced');
  const lastWord = faced.lastIndexOf(' ') + 1;
  const [facedStart, facedEnd] = [faced.slice(0, lastWord), faced.slice(lastWord)];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
      <ol className="space-y-3">
        {entries.map((entry, index) => {
          const isChosen = index === chosenIndex;
          // A competition's clubs carry the scores file's own rank; the home lists are numbered by place.
          const rank = entry.fileRank ?? index + 1;
          const choose = () => setChosenKey(entry.key);
          // Clicking anywhere on the card chooses it, except on a link or the info button.
          const onCardClick = (e: MouseEvent) => {
            if (clickChoosesCard(e.target as HTMLElement, e)) choose();
          };
          const onNameKey = (e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              choose();
            }
          };
          // A name with a page is a link, so the card itself can be chosen from the keyboard instead.
          const linked = Boolean(entry.addressName);
          const onCardKey = (e: KeyboardEvent) => {
            if (e.target === e.currentTarget) onNameKey(e);
          };
          return (
            <li
              key={entry.key}
              onClick={onCardClick}
              tabIndex={linked ? 0 : undefined}
              onKeyDown={linked ? onCardKey : undefined}
              aria-current={linked && isChosen ? 'true' : undefined}
              className="cursor-pointer rounded-xl border-2 bg-[#16181d] p-3 transition-colors hover:bg-[#1b1e24] focus-within:ring-2 focus-within:ring-white/60 sm:p-4"
              style={{ borderColor: isChosen ? colour : '#2a2c33' }}
            >
              <div className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-4 ${rowColumns}`}>
                <span className="relative">
                  <span
                    className="text-display flex h-9 w-9 items-center justify-center rounded-lg text-lg"
                    style={
                      index === 0
                        ? { backgroundColor: colour, color: '#111111', outline: '1px solid #f4c95d' }
                        : { backgroundColor: '#2a2c33', color: '#e5e7eb' }
                    }
                  >
                    <span className="sr-only">{t('rankedCards.rankLabel', { rank })}</span>
                    <span aria-hidden="true">{rank}</span>
                  </span>
                  <RankMarker entry={entry} category={category} rank={rank} />
                </span>

                <div className="min-w-0">
                  {linked ? (
                    <EntityLink
                      kind={category.id === 'clubs' ? 'club' : 'player'}
                      addressName={entry.addressName}
                      role={category.id}
                      className="line-clamp-2 max-w-full break-words rounded text-left text-base font-bold text-white"
                    >
                      {entry.name}
                    </EntityLink>
                  ) : (
                    <button
                      type="button"
                      aria-pressed={isChosen}
                      aria-label={t('rankedCards.chooseLabel', { name: entry.name })}
                      onClick={e => { e.stopPropagation(); choose(); }}
                      onKeyDown={onNameKey}
                      className="block max-w-full rounded text-left text-base font-bold text-white focus:outline-none focus-visible:underline"
                    >
                      <span className="line-clamp-2 break-words">{entry.name}</span>
                    </button>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    <LeagueBadge league={entry.league} size={18} />
                    {entry.club !== entry.name && (
                      <EntityLink kind="club" addressName={entry.clubAddressName} className="line-clamp-2 min-w-0 break-words text-xs text-gray-300">{entry.club}</EntityLink>
                    )}
                    <StreakBadge badge={entry.badge} colour={colour} />
                  </div>
                  {linked && (
                    <div className="mt-2">
                      <Link
                        to={compareLink({ category: category.id, view: compareView, names: [entry.addressName as string] })}
                        aria-label={t('compare.buttonLabel', { name: entry.name })}
                        data-compare-button
                        className={COMPARE_LINK}
                      >
                        {t('compare.button')}
                      </Link>
                    </div>
                  )}
                </div>

                <ScoreRing score={entry.top5Score} colour={colour} size={68} gold={index === 0} fewMatches={entry.fewMatches ? (category.id === 'clubs' ? 'club' : 'player') : undefined} />

                <dl className={`col-span-3 grid gap-x-4 gap-y-3 ${phoneColumns} ${wideColumns} xl:col-span-1`}>
                  {columns.map((column, i) => (
                    <div key={column.key} className="flex min-w-0 flex-col">
                      {/* The name takes any spare height, so the numbers in a row line up. */}
                      <dt className="min-h-[2.1em] grow text-[11px] leading-tight text-gray-400" title={column.label}>{v31 ? column.short : <PhoneLabel full={column.label} short={column.short} />}</dt>
                      <dd className="mt-0.5 whitespace-nowrap text-lg font-bold tabular-nums leading-tight text-white">
                        {formatCell(category.id, column, rows[index][i], v31)}
                      </dd>
                      <div className="mt-1.5">
                        <ThinBar fraction={fractions[index][i] ?? 0} colour={colour} />
                      </div>
                    </div>
                  ))}
                </dl>

                <div className="col-span-3 xl:col-span-1">
                  <p className="mb-1 whitespace-nowrap text-[11px] leading-tight text-gray-400 xl:whitespace-normal">
                    {facedStart}
                    {/* The last word and the info button stay together when the label wraps. */}
                    <span className="whitespace-nowrap">
                      {facedEnd}
                      <span data-keep-choice><OpponentsInfo /></span>
                    </span>
                  </p>
                  <OpponentsMeter level={entry.opponentsFaced} colour={colour} />
                </div>

                {category.id === 'clubs' && (entry.form || entry.championsLeague) && (
                  <div className="col-span-3 border-t border-[#2a2a2a] pt-3 xl:col-span-5">
                    <ClubExtras entry={entry} lastFiveLabel={lastFiveLabel} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {comparable.length >= 2 && (
        <p className="mt-3">
          <Link
            to={compareLink({ category: category.id, view: compareView, names: comparable.map(e => e.addressName as string) })}
            aria-label={t('compare.theseLabel', { number: comparable.length })}
            data-compare-these
            className={COMPARE_LINK}
          >
            {t('compare.these')}
          </Link>
        </p>
      )}
      </div>

      <aside ref={aside.ref} className={`space-y-4 lg:self-start ${aside.fits ? 'lg:sticky lg:top-4' : ''}`} aria-label={t('rankedCards.chartsLabel')}>
        <WherePanel entries={entries} category={category} />
        <WhyPanel entries={entries} chosenIndex={chosenIndex} onChoose={setChosenKey} category={category} />
      </aside>
    </div>
  );
}
