import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EntityLink } from '../EntityLink';
import { PhoneLabel } from '../PhoneLabel';
import { LeagueBadge } from '../LeagueBadge';
import { OpponentsMeter, ScoreChip } from './charts';
import { StreakBadge } from './StreakBadge';
import {
  FILE_CATEGORY, findFileEntry, formatWeight, ingredientName, leagueIdForList, listForLeague, listFromEntryKey, matchesThroughOf, rankMove, useRulesVersion, useScores,
} from '../../services/scoresService';
import type { Ingredient, RulesVersion, ScoreList, ScoresFile } from '../../services/scoresService';
import type { Category, CategoryData, CategoryId, StatColumn, StatValue, Top5Entry } from './top5Data';
import { statValueText } from '../../services/statText';
import { DEFAULT_ORDER, TOP_CLUBS, clubsView, orderRows, rankColumns, top5Rows, type ClubOrder } from '../../data/clubTable.mjs';
import { formatDateTime, formatGrouped, formatNumber, formatWeekdayDateTime } from '../../text/format.mjs';
import { hasText, pageLanguage, t, tryText } from '../../text/text.mjs';

// Building blocks shared by the Top 5 tabs.

export const DASH = '–';

export function formatStat(value: StatValue): string {
  if (value === null || value === '') return DASH;
  return typeof value === 'number' ? formatNumber(pageLanguage(), value) : String(value);
}

/** A stat cell: a rules v3.1 value is written by its key (whole count, one or two decimals), any other as formatStat does. */
export function formatCell(categoryId: CategoryId, column: StatColumn, value: StatValue, v31: boolean): string {
  return v31 ? statValueText(categoryId, column.key, value) : formatStat(value);
}

/** Like formatStat, with a thousands separator from 1,000 up (for the big numbers on a page's stat cards). */
export function formatStatGrouped(value: StatValue): string {
  return typeof value === 'number' ? formatGrouped(pageLanguage(), value) : formatStat(value);
}

/** Which matches the scores include and when they were last checked, in the visitor's local time. */
export function LastUpdated({ time }: { time: Date | null }) {
  const { scores, loading } = useScores(); // re-renders when a newer file arrives
  const through = matchesThroughOf(scores);
  const checked = time ? formatDateTime(pageLanguage(), time) : DASH;
  // The answer will be two lines of about this width. The same two lines are laid out but not drawn (with today's date as
  // a stand-in that nobody can see): while loading, and under the single line shown when there is no scores file, so the
  // box keeps its size and nothing below it moves.
  const now = new Date();
  const room = (
    <p aria-hidden="true" className="invisible text-xs text-gray-300 [grid-area:1/1]">
      <span className="block">{t('scores.includesUpTo', { date: formatWeekdayDateTime(pageLanguage(), now) })}</span>
      <span className="block">{t('scores.updatedHourly', { time: formatDateTime(pageLanguage(), now) })}</span>
    </p>
  );
  if (loading) return <div className="grid">{room}</div>;
  if (!through) {
    return (
      <div className="grid">
        {room}
        <p className="text-xs text-gray-300 [grid-area:1/1]">{t('scores.lastUpdated', { time: checked })}</p>
      </div>
    );
  }
  return (
    <p className="text-xs text-gray-300">
      <span className="block">
        {t('scores.includesUpTo', { date: formatWeekdayDateTime(pageLanguage(), through) })}
      </span>
      <span className="block">{t('scores.updatedHourly', { time: checked })}</span>
    </p>
  );
}

/** Small info button beside "Opponents faced". Opens on click or focus; closes on Escape or clicking away. */
export function OpponentsInfo({ largeTarget = false }: { largeTarget?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 256 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const show = () => {
    // Measured from the drawn circle, so the explanation opens at the same place whatever the size of the tap area.
    const rect = buttonRef.current?.firstElementChild?.getBoundingClientRect();
    if (rect) {
      const width = Math.min(256, window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8));
      setPos({ top: rect.bottom + 6, left, width });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus({ preventScroll: true });
      }
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!buttonRef.current?.contains(target) && !popRef.current?.contains(target)) setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t('opponents.infoButton')}
        aria-expanded={open}
        onClick={show}
        onFocus={show}
        // The button is 44 px on a phone, with margins that give the room back: what is drawn stays the 16 px circle.
        className="group/info relative ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full align-middle before:absolute before:-inset-3.5 before:content-[''] max-[700px]:-my-3.5 max-[700px]:-mr-3.5 max-[700px]:-ml-2.5 max-[700px]:h-11 max-[700px]:w-11 max-[700px]:before:hidden"
      >
        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-gray-500 text-[10px] font-semibold leading-none text-gray-300 group-hover/info:border-gray-300 group-hover/info:text-white">i</span>
      </button>
      {open && (
        <div
          ref={popRef}
          role="dialog"
          aria-label={t('opponents.infoTitle')}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width }}
          className="t5-popover z-50 whitespace-normal p-3 text-left text-xs font-normal normal-case leading-snug tracking-normal text-gray-200 shadow-lg"
        >
          {t('opponents.info')}
        </div>
      )}
    </>
  );
}

/** The phone form of an ingredient's name (Spanish only, see PhoneLabel): its text in "ingredientsPhone" where it has one, otherwise the short form. */
function phoneIngredientName(item: { key: string; label: string }, list: ScoreList | null): string {
  const championsKey = `${item.key}ChampionsLeague`;
  const key = list === 'champions-league' && hasText(`ingredientsPhone.${championsKey}`) ? championsKey : item.key;
  return tryText(`ingredientsPhone.${key}`) ?? ingredientName(item, list, true);
}

/** The ingredients (name + weight) of the first entry of this category on this page's list in the scores file, or null if unavailable. */
function liveIngredients(scores: ScoresFile | null, id: CategoryId, leagueId?: string): Ingredient[] | null {
  const first = scores?.categories?.[FILE_CATEGORY[id]]?.[listForLeague(leagueId)]?.[0];
  return first?.ingredients?.length ? first.ingredients : null;
}

export function HowCalculated({ id, inCompetition, leagueId }: { id: CategoryId; inCompetition: boolean; leagueId?: string }) {
  const { scores } = useScores();
  return <HowCalculatedFromFile id={id} inCompetition={inCompetition} list={listForLeague(leagueId)} ingredients={liveIngredients(scores, id, leagueId)} />;
}

/** The explanation for the scores file that is loaded: the v3.0 wording under rules v3.0, today's wording otherwise. */
export function HowCalculatedFromFile(props: { id: CategoryId; inCompetition: boolean; list: ScoreList; ingredients: Ingredient[] | null }) {
  const { rules, ready } = useRulesVersion();
  // Until the scores file has arrived (or failed) it is not known which wording is right, so none is shown yet.
  return ready ? <HowCalculatedText {...props} rules={rules} /> : null;
}

/**
 * The "How it works" text of a category (kept ready for the page that will show it): the updated striker text under
 * rules v3.1 (assists now count before shots on target), the text of every other category and rules version as it was.
 */
export function howItWorksKey(id: CategoryId, rules: RulesVersion): string {
  return rules === '3.1' && id === 'strikers' ? 'howItWorksV31.strikers' : `howItWorks.${id}`;
}

/** The sentences of the explanation, by rules version. Rules newer than the newest known are read as v3.1. */
export function explanationKeys(id: CategoryId, inCompetition: boolean, leagueId: string | undefined, rules: RulesVersion): string[] {
  if (rules === '3.1' && id !== 'clubs') {
    // The v3.0 sentences, then the line that says what the cards show and that the score is per 90 minutes.
    return [...explanationKeys(id, inCompetition, leagueId, '3.0'), 'explanationsV31.cardTotals'];
  }
  if (rules === '3.0' || rules === '3.1') {
    const ucl = leagueId === 'ucl';
    if (id === 'clubs') {
      return inCompetition
        ? [ucl ? 'explanationsV3.clubsChampionsLeague' : 'explanationsV3.clubsLeague']
        : ['explanationsV3.clubsHome', 'explanations.combined'];
    }
    return inCompetition
      ? [ucl ? 'explanationsV3.playersChampionsLeague' : 'explanationsV3.playersLeague', 'explanations.playerMinutes']
      : ['explanationsV3.playersHome', 'explanations.playerMinutes', 'explanations.combined'];
  }
  if (id === 'clubs') {
    return inCompetition
      ? [leagueId === 'ucl' ? 'explanations.clubChampionsLeague' : 'explanations.clubLeague']
      : ['explanations.club', 'explanations.combined'];
  }
  return inCompetition
    ? ['explanations.playerCompetition', 'explanations.playerMinutes']
    : ['explanations.player', 'explanations.playerMinutes', 'explanations.combined'];
}

/** The explanation itself. Takes its ingredients and the rules version as given, so it can be drawn without any loading. */
export function HowCalculatedText({ id, inCompetition, list, ingredients, rules }: { id: CategoryId; inCompetition: boolean; list: ScoreList; ingredients: Ingredient[] | null; rules: RulesVersion }) {
  const leagueId = leagueIdForList(list) ?? undefined;
  const sentences = explanationKeys(id, inCompetition, leagueId, rules).map(key => t(key));
  return (
    <div className="t5-card mt-6 p-4">
      <h3 className="text-display mb-2 text-sm text-gray-200">{t('explanations.heading')}</h3>
      {sentences.map(text => (
        <p key={text} className="mb-2 text-sm text-gray-400">{text}</p>
      ))}
      {ingredients && (
        <dl className="mt-3 space-y-1.5 border-t border-[#2a2e35] pt-3">
          {ingredients.map(({ key, label, weight }) => (
            <div key={key} className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-gray-400"><PhoneLabel full={ingredientName({ key, label }, list)} short={phoneIngredientName({ key, label }, list)} /></dt>
              <dd className="tabular-nums text-gray-100">{formatWeight(weight)}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-3 border-t border-[#2a2e35] pt-3">
        <h4 className="text-display mb-1 text-sm text-gray-200">{t('explanations.opponentsHeading')}</h4>
        <p className="mb-2 text-sm text-gray-400">{t(`explanations.opponents.${id}`)}</p>
        <p className="text-sm text-gray-400">{t('explanations.opponentsNote')}</p>
      </div>
      <div className="mt-3 border-t border-[#2a2e35] pt-3">
        <h4 className="text-display mb-1 text-sm text-gray-200">{t('explanations.streakHeading')}</h4>
        <p className="text-sm text-gray-400">{t('explanations.streak')}</p>
      </div>
    </div>
  );
}

/**
 * An entry's change of rank as the marker writes it (text) and says it (sentence); null when there is none to show:
 * no change information, the rank did not move, or the number shown is not the file's own rank.
 */
export function useRankMove() {
  const { scores } = useScores();
  return (entry: Top5Entry, category: Category, rank: number): { text: string; sentence: string } | null => {
    const list = listFromEntryKey(entry.key);
    if (!scores || !list) return null;
    const fileEntry = findFileEntry(scores, FILE_CATEGORY[category.id], list, entry.name, entry.club);
    if (!fileEntry || fileEntry.rank !== rank) return null;
    const move = rankMove(fileEntry, entry.club);
    if (!move) return null;
    const text = move.places === null ? t('rankMarker.new') : move.places > 0 ? t('rankMarker.up', { places: move.places }) : t('rankMarker.down', { places: Math.abs(move.places) });
    return { text, sentence: move.sentence };
  };
}

/**
 * A small marker beside a rank: "▲7" (moved up 7 places), "▼2" or "New", with
 * the explanation on hover and keyboard focus and as the screen-reader label.
 * It sits under the rank without taking any width, and uses the site's plain
 * grey text. Nothing is shown when there is no change information, when the
 * rank did not move, or when the number shown is not the file's own rank.
 */
export function RankMarker({ entry, category, rank }: { entry: Top5Entry; category: Category; rank: number }) {
  const move = useRankMove()(entry, category, rank);
  if (!move) return null;
  const { text } = move;
  return (
    <span
      role="img"
      tabIndex={0}
      aria-label={move.sentence}
      // On a phone the box is 44 px, reaching up over the rank; the words stay where they were.
      className="group absolute left-1/2 top-full z-10 -translate-x-1/2 whitespace-nowrap rounded text-[10px] font-semibold leading-3 text-gray-300 max-[700px]:top-[calc(100%-24px)] max-[700px]:flex max-[700px]:h-11 max-[700px]:w-11 max-[700px]:justify-center max-[700px]:pt-6"
    >
      <span aria-hidden="true">{text}</span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-full left-0 mb-1 hidden w-max max-[700px]:bottom-[calc(100%-20px)] max-w-[14rem] whitespace-normal rounded border border-[#2a2e35] bg-[#0b0c0e] px-2 py-1 text-left text-xs font-normal leading-tight text-gray-200 group-hover:block group-focus:block"
      >
        {move.sentence}
      </span>
    </span>
  );
}

/** "Order by: Top5 Score | Points": two buttons, one pressed. Changes nothing but the order of the rows below. */
function OrderControl({ order, onChoose }: { order: ClubOrder; onChoose: (order: ClubOrder) => void }) {
  const options: Array<[ClubOrder, string]> = [['score', t('common.topScore')], ['points', t('table.orderPoints')]];
  return (
    <div role="group" aria-label={t('table.orderBy')} className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
      <span aria-hidden="true" className="text-sm text-gray-300">{t('table.orderBy')}:</span>
      <div className="t5-seg">
        {options.map(([value, label]) => {
          const on = order === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              onClick={() => onChoose(value)}
              className="min-h-[44px]"
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// The first two columns stay put while the rest scrolls sideways on a phone: the same technique, colours and edge as the top-20 player table.
const RANK_WIDTH = 'w-[3.5rem] min-w-[3.5rem] max-w-[3.5rem]';
const NAME_AT = 'left-[3.5rem]';
const NAME_WIDTH = 'w-[10rem] min-w-[10rem] max-w-[10rem] sm:w-[15rem] sm:min-w-[15rem] sm:max-w-[15rem]';
const STICKY_HEAD = 'sticky z-20 bg-[#16181d]';
const STICKY_CELL = 'sticky bg-[#16181d] group-hover:bg-[#1c1f25]';
const EDGE = 'shadow-[1px_0_0_#2a2c33]';

/**
 * The full Clubs table of a competition page (its first five rows until "Show all"), in one of two orders: Top5 Score
 * (the start) or the league table (points, goal difference, goals scored).
 * The first column shows the place in the chosen order: the Top5 rank (with its
 * change marker) under Top5 Score, the league position under Points. The "other
 * rank" column shows the one the first column does not.
 */
export function CategoryTable({ category, data }: { category: Category; data: CategoryData }) {
  const { entries, tableAsOf, checkingLive } = data;
  const [order, setOrder] = useState<ClubOrder>(DEFAULT_ORDER);
  const rows = useMemo(() => orderRows(top5Rows(entries), order), [entries, order]);
  // The first five rows of the chosen order; every row is in the page. Opening and closing leave the button where it was.
  const [open, setOpen] = useState(false);
  const view = clubsView(rows.length, open);
  const button = useRef<HTMLButtonElement>(null);
  const top = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (top.current === null || !button.current) return;
    const moved = button.current.getBoundingClientRect().top - top.current;
    top.current = null;
    if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: 'instant' });
  }, [open]);
  return (
    <div>
      <OrderControl order={order} onChoose={setOrder} />
      <div
        role="region"
        aria-label={t('clubsTable.region', { category: category.label })}
        tabIndex={0}
        data-club-table-box
        className="t5-table-box"
      >
        <table id="club-table" className="w-full min-w-[1000px]">
          <thead>
            <tr className="border-b border-[#2a2e35] text-xs text-gray-400">
              <th className={`${STICKY_HEAD} left-0 ${RANK_WIDTH} px-2 py-3 text-left font-normal`}>
                <span aria-hidden="true">{t('table.rank')}</span>
                <span className="sr-only">{t(order === 'points' ? 'table.tablePosition' : 'table.top5Rank')}</span>
              </th>
              <th className={`${STICKY_HEAD} ${NAME_AT} ${NAME_WIDTH} ${EDGE} px-3 py-3 text-left font-normal`}>{t('table.name')}</th>
              <th className="px-2 pb-3 text-center font-normal">{t(order === 'points' ? 'table.top5Rank' : 'table.position')}</th>
              <th className="px-2 pb-3 text-center font-normal">{t('common.topScore')}</th>
              <th className="px-2 pb-3 text-center font-normal">{t('common.opponentsFaced')}<OpponentsInfo /></th>
              <th className="px-2 pb-3 text-center font-normal">{t('table.matches')}</th>
              {category.statLabels.map(label => (
                <th key={label} className="px-2 pb-3 text-center font-normal">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, at) => {
              const { entry, rank } = row;
              const cols = rankColumns(row, order);
              return (
              <tr key={entry.key} hidden={!open && at >= TOP_CLUBS} data-club-row className="group border-b border-[#2a2e35] transition-colors hover:bg-white/5">
                <td className={`${STICKY_CELL} left-0 z-20 ${RANK_WIDTH} px-2 py-3`}>
                  <span className="relative inline-block">
                    <span
                      className="text-display inline-block min-w-[1.75rem] rounded-md px-1.5 text-center text-base text-gray-400"
                      style={cols.gold ? { outline: '1px solid #f4c95d' } : undefined}
                    >
                      {cols.first ?? DASH}
                    </span>
                    {cols.marker && rank !== null && <RankMarker entry={entry} category={category} rank={rank} />}
                  </span>
                </td>
                <td className={`${STICKY_CELL} z-10 ${NAME_AT} ${NAME_WIDTH} ${EDGE} px-3 py-3`}>
                  <div className="flex items-center gap-2.5">
                    <div className="min-w-0">
                      <p className="break-words font-medium text-gray-100">
                        <EntityLink kind={category.id === 'clubs' ? 'club' : 'player'} addressName={entry.addressName} role={category.id}>{entry.name}</EntityLink>
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        {entry.club !== entry.name && (
                          <EntityLink kind="club" addressName={entry.clubAddressName} className="min-w-0 break-words text-xs text-gray-400">{entry.club}</EntityLink>
                        )}
                        <LeagueBadge league={entry.league} size={16} />
                      </div>
                      {entry.badge && <div className="mt-1"><StreakBadge badge={entry.badge} colour={category.colour} /></div>}
                    </div>
                  </div>
                </td>
                <td className="px-2 py-3 text-center text-sm tabular-nums text-gray-200">{formatStat(cols.other)}</td>
                <td className="px-2 py-3 text-center"><ScoreChip score={entry.top5Score} colour={category.colour} gold={rank === 1} fewMatches={entry.fewMatches ? (category.id === 'clubs' ? 'club' : 'player') : undefined} /></td>
                <td className="px-2 py-3 text-center">
                  <OpponentsMeter level={entry.opponentsFaced} colour={category.colour} align="center" />
                </td>
                <td className="px-2 py-3 text-center text-sm tabular-nums text-gray-200">{formatStat(entry.played ?? null)}</td>
                {(entry.table ?? entry.stats).map((value, i) => (
                  <td key={i} className="px-2 py-3 text-center text-sm tabular-nums text-gray-200">
                    {formatStat(value)}
                  </td>
                ))}
              </tr>
            );
            })}
          </tbody>
        </table>
      </div>

      {view.button && (
        <div data-disclosure="clubs-table" className="mt-3">
          <button
            ref={button}
            type="button"
            aria-expanded={view.expanded}
            aria-controls="club-table"
            data-disclosure-button
            className="t5-btn w-full"
            onClick={() => { top.current = button.current?.getBoundingClientRect().top ?? null; setOpen(o => !o); }}
          >
            {t(view.labelKey, { count: rows.length })}
          </button>
        </div>
      )}

      {tableAsOf && (
        <p className="mt-3 text-xs text-gray-400">
          {t(checkingLive ? 'table.asOfChecking' : 'table.asOf', { time: formatDateTime(pageLanguage(), tableAsOf) })}
        </p>
      )}
    </div>
  );
}
