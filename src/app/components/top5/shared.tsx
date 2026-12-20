import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ClubCrest } from '../ClubCrest';
import { EntityLink } from '../EntityLink';
import { LeagueBadge } from '../LeagueBadge';
import { OpponentsMeter, ScoreChip } from './charts';
import { StreakBadge } from './StreakBadge';
import {
  FILE_CATEGORY, findFileEntry, formatWeight, ingredientName, leagueIdForList, listForLeague, listFromEntryKey, matchesThroughOf, rankMove, useRulesVersion, useScores,
} from '../../services/scoresService';
import type { Ingredient, RulesVersion, ScoreList, ScoresFile } from '../../services/scoresService';
import type { Category, CategoryData, CategoryId, StatValue, Top5Entry } from './top5Data';
import { DEFAULT_SORT, ariaSort, nextSort, sortRows, top5Rows, type SortState } from '../../data/clubTable.mjs';
import { formatDateTime, formatGrouped, formatNumber, formatWeekdayDateTime } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';

// Building blocks shared by the Top 5 tabs.

export const DASH = '–';

export function formatStat(value: StatValue): string {
  if (value === null || value === '') return DASH;
  return typeof value === 'number' ? formatNumber(pageLanguage(), value) : String(value);
}

/** Like formatStat, with a thousands separator from 1,000 up (for the big numbers on a page's stat cards). */
export function formatStatGrouped(value: StatValue): string {
  return typeof value === 'number' ? formatGrouped(pageLanguage(), value) : formatStat(value);
}

/** Which matches the scores include and when they were last checked, in the visitor's local time. */
export function LastUpdated({ time }: { time: Date | null }) {
  const { scores } = useScores(); // re-renders when a newer file arrives
  const through = matchesThroughOf(scores);
  const checked = time ? formatDateTime(pageLanguage(), time) : DASH;
  if (!through) {
    return (
      <p className="text-xs text-gray-300">
        {t('scores.lastUpdated', { time: checked })}
      </p>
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
    const rect = buttonRef.current?.getBoundingClientRect();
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
        className={`relative ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-gray-500 align-middle text-[10px] font-semibold leading-none text-gray-300 hover:border-gray-300 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-300${largeTarget ? " before:absolute before:-inset-3.5 before:content-['']" : ''}`}
      >
        i
      </button>
      {open && (
        <div
          ref={popRef}
          role="dialog"
          aria-label={t('opponents.infoTitle')}
          style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width }}
          className="z-50 whitespace-normal rounded-lg border border-gray-700 bg-[#111111] p-3 text-left text-xs font-normal normal-case leading-snug tracking-normal text-gray-200 shadow-lg"
        >
          {t('opponents.info')}
        </div>
      )}
    </>
  );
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

/** The sentences of the explanation, by rules version. */
export function explanationKeys(id: CategoryId, inCompetition: boolean, leagueId: string | undefined, rules: RulesVersion): string[] {
  if (rules === '3.0') {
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
    <div className="mt-6 rounded-lg border border-gray-800 bg-[#1a1a1a] p-4">
      <h4 className="text-display mb-2 text-sm text-gray-200">{t('explanations.heading')}</h4>
      {sentences.map(text => (
        <p key={text} className="mb-2 text-sm text-gray-400">{text}</p>
      ))}
      {ingredients && (
        <dl className="mt-3 space-y-1.5 border-t border-gray-800 pt-3">
          {ingredients.map(({ key, label, weight }) => (
            <div key={key} className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-gray-400">{ingredientName({ key, label }, list)}</dt>
              <dd className="tabular-nums text-gray-100">{formatWeight(weight)}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-3 border-t border-gray-800 pt-3">
        <h5 className="text-display mb-1 text-sm text-gray-200">{t('explanations.opponentsHeading')}</h5>
        <p className="mb-2 text-sm text-gray-400">{t(`explanations.opponents.${id}`)}</p>
        <p className="text-sm text-gray-400">{t('explanations.opponentsNote')}</p>
      </div>
      <div className="mt-3 border-t border-gray-800 pt-3">
        <h5 className="text-display mb-1 text-sm text-gray-200">{t('explanations.streakHeading')}</h5>
        <p className="text-sm text-gray-400">{t('explanations.streak')}</p>
      </div>
    </div>
  );
}

/** The league / competition table (Clubs tab on a league page): a compact table with a small score chip. */
/**
 * A small marker beside a rank: "▲7" (moved up 7 places), "▼2" or "New", with
 * the explanation on hover and keyboard focus and as the screen-reader label.
 * It sits under the rank without taking any width, and uses the site's plain
 * grey text. Nothing is shown when there is no change information, when the
 * rank did not move, or when the number shown is not the file's own rank.
 */
export function RankMarker({ entry, category, rank }: { entry: Top5Entry; category: Category; rank: number }) {
  const { scores } = useScores();
  const list = listFromEntryKey(entry.key);
  if (!scores || !list) return null;
  const fileEntry = findFileEntry(scores, FILE_CATEGORY[category.id], list, entry.name, entry.club);
  if (!fileEntry || fileEntry.rank !== rank) return null;
  const move = rankMove(fileEntry, entry.club);
  if (!move) return null;
  const text = move.places === null ? t('rankMarker.new') : move.places > 0 ? t('rankMarker.up', { places: move.places }) : t('rankMarker.down', { places: Math.abs(move.places) });
  return (
    <span
      role="img"
      tabIndex={0}
      aria-label={move.sentence}
      className="group absolute left-1/2 top-full z-10 -translate-x-1/2 whitespace-nowrap rounded text-[10px] font-semibold leading-3 text-gray-300 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/60"
    >
      <span aria-hidden="true">{text}</span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-full left-0 mb-1 hidden w-max max-w-[14rem] whitespace-normal rounded border border-[#2a2c33] bg-[#0f1115] px-2 py-1 text-left text-xs font-normal leading-tight text-gray-200 group-hover:block group-focus:block"
      >
        {move.sentence}
      </span>
    </span>
  );
}

/** A column header that sorts the table: a button with an arrow on the active column; the cell carries aria-sort. */
function SortHeader({ label, columnKey, sort, onSort, children }: {
  label: string;
  columnKey: string;
  sort: SortState;
  onSort: (key: string) => void;
  children?: ReactNode;
}) {
  const active = sort.key === columnKey;
  return (
    <th aria-sort={ariaSort(sort, columnKey)} className="px-1 pb-1 text-center font-normal">
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded px-1.5 text-xs hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${active ? 'font-semibold text-white' : 'text-gray-400'}`}
      >
        <span>{label}</span>
        {/* The arrow's room is always kept, so pressing a header never shifts the columns. */}
        <span aria-hidden="true" className={`inline-block w-3 text-[10px] ${active ? '' : 'invisible'}`}>{sort.direction === 'asc' ? '▲' : '▼'}</span>
      </button>
      {children}
    </th>
  );
}

/**
 * The full Clubs table of a competition page. Every column that holds a number
 * sorts when its header is pressed (again to reverse); it starts on Top5 Score,
 * highest first. The number beside each club is always its Top5 rank.
 */
export function CategoryTable({ category, data }: { category: Category; data: CategoryData }) {
  const { entries, tableAsOf, checkingLive } = data;
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const rows = useMemo(() => sortRows(top5Rows(entries), sort), [entries, sort]);
  const onSort = (key: string) => setSort(current => nextSort(current, key));
  return (
    <div>
      <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[1000px]">
          <thead>
            <tr className="border-b border-gray-800 text-xs text-gray-400">
              <th className="px-2 pb-3 text-left font-normal">{t('table.rank')}</th>
              <th className="pb-3 text-left font-normal">{t('table.name')}</th>
              <SortHeader label={t('common.topScore')} columnKey="score" sort={sort} onSort={onSort} />
              <th className="px-2 pb-3 text-center font-normal">{t('common.opponentsFaced')}<OpponentsInfo /></th>
              <SortHeader label={t('table.position')} columnKey="position" sort={sort} onSort={onSort} />
              <SortHeader label={t('table.matches')} columnKey="matches" sort={sort} onSort={onSort} />
              {category.statLabels.map((label, i) => (
                <SortHeader key={label} label={label} columnKey={`stat${i}`} sort={sort} onSort={onSort} />
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ entry, rank }) => (
              <tr key={entry.key} className="border-b border-gray-800 transition-colors hover:bg-white/5">
                <td className="px-2 py-3">
                  <span className="relative inline-block">
                    <span
                      className="text-display inline-block min-w-[1.75rem] rounded-md px-1.5 text-center text-base text-gray-400"
                      style={rank === 1 ? { outline: '1px solid #f4c95d' } : undefined}
                    >
                      {rank ?? DASH}
                    </span>
                    {rank !== null && <RankMarker entry={entry} category={category} rank={rank} />}
                  </span>
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-2.5">
                    <ClubCrest club={entry.club} size={28} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-gray-100">
                        <EntityLink kind={category.id === 'clubs' ? 'club' : 'player'} addressName={entry.addressName} role={category.id}>{entry.name}</EntityLink>
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        {entry.club !== entry.name && (
                          <EntityLink kind="club" addressName={entry.clubAddressName} className="truncate text-xs text-gray-400">{entry.club}</EntityLink>
                        )}
                        <LeagueBadge league={entry.league} size={16} />
                      </div>
                      {entry.badge && <div className="mt-1"><StreakBadge badge={entry.badge} colour={category.colour} /></div>}
                    </div>
                  </div>
                </td>
                <td className="px-2 py-3 text-center"><ScoreChip score={entry.top5Score} colour={category.colour} gold={rank === 1} fewMatches={entry.fewMatches ? (category.id === 'clubs' ? 'club' : 'player') : undefined} /></td>
                <td className="px-2 py-3 text-center">
                  <OpponentsMeter level={entry.opponentsFaced} colour={category.colour} align="center" />
                </td>
                <td className="px-2 py-3 text-center text-sm tabular-nums text-gray-200">{formatStat(entry.position ?? null)}</td>
                <td className="px-2 py-3 text-center text-sm tabular-nums text-gray-200">{formatStat(entry.played ?? null)}</td>
                {entry.stats.map((value, i) => (
                  <td key={i} className="px-2 py-3 text-center text-sm tabular-nums text-gray-200">
                    {formatStat(value)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {tableAsOf && (
        <p className="mt-3 text-xs text-gray-400">
          {t(checkingLive ? 'table.asOfChecking' : 'table.asOf', { time: formatDateTime(pageLanguage(), tableAsOf) })}
        </p>
      )}
    </div>
  );
}
