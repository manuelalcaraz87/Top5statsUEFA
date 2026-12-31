import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { entityPath } from '../../data/addresses.mjs';
import { TAB_OF_CATEGORY, leagueCodeOfView } from '../../data/playerPage.mjs';
import { squadGroups, squadInOrder, squadRow, unscoredCount, RANKED_SHARE } from '../../data/squad.mjs';
import type { SquadPlayer, SquadRow, SquadTotals } from '../../data/squad.mjs';
import { statLabel, statValueText } from '../../services/statText';
import { formatDate, formatGrouped } from '../../text/format.mjs';
import { pageLanguage, t, tryText } from '../../text/text.mjs';
import { CARD } from './PageParts';
import { formatScore } from '../top5/charts';
import { CATEGORIES } from '../top5/top5Data';

// The club page's Squad section: every player of the club in this view, one row
// each in one list, the ranked ones first. The rows come from the club's own page
// file (the view's "squad" and "unscoredPlayers"); a file without them shows
// nothing. The season totals come from the file the build writes for the club.

const GOLD = '#f4c95d';
const GREY_BAR = '#6b7280';
/** A phone shows this many rows until "Show all"; every row is in the page. */
const PHONE_ROWS = 8;
const LINK = 'inline-flex min-h-[44px] items-center rounded-md underline-offset-2 hover:underline';

function rankLine(rank: number, view: string): string {
  const code = leagueCodeOfView(view);
  if (!code) return t('clubPage.squad.rank.europe', { rank, inCompetition: t('in.europe') });
  if (code === 'ucl') return t('clubPage.squad.rank.championsLeague', { rank });
  return t('clubPage.squad.rank.league', { rank, inCompetition: t(`in.${code}`) });
}

/** The share of the club's minutes: a bar from 0 to 100% with a mark at 50% and the number beside it. */
function ShareBar({ share, colour }: { share: number; colour: string }) {
  const text = t('clubPage.squad.share', { share: String(share) });
  return (
    <div className="flex min-w-0 items-center gap-2" title={text}>
      <div role="img" aria-label={t('clubPage.squad.shareBar', { share: String(share) })} className="relative h-2 min-w-[72px] flex-1 rounded-full bg-[#2d2f36]">
        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${share}%`, backgroundColor: colour }} />
        <div aria-hidden="true" className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded bg-gray-200" style={{ left: `${RANKED_SHARE}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right text-sm tabular-nums text-gray-200">{share}%</span>
    </div>
  );
}

function Row({ player, row, view, totals, v31, folded }: { player: SquadPlayer; row: SquadRow; view: string; totals?: SquadTotals; v31: boolean; folded: boolean }) {
  const lang = pageLanguage();
  const ranked = row.state === 'ranked';
  const tabId = TAB_OF_CATEGORY[player.role];
  const cat = CATEGORIES[tabId as keyof typeof CATEGORIES];
  const label = (key: string) => (v31 ? statLabel(tabId, key, true) : tryText(`statsShort.${tabId}.${key}`) ?? t(`stats.${tabId}.${key}`));
  return (
    <li
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-t border-[#2a2e35] py-2.5 first:border-t-0 lg:grid-cols-[minmax(0,1.5fr)_4rem_minmax(0,2fr)_minmax(0,12rem)] ${ranked ? 'text-gray-100' : 'text-gray-400'} ${folded ? 'max-md:hidden' : ''}`}
      data-squad-row={row.state}
    >
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2">
          <Link
            to={{ pathname: entityPath('player', player.addressName), search: row.search }}
            className={`${LINK} min-w-0 break-words font-semibold max-md:min-w-[44px] ${ranked ? 'text-white' : 'text-gray-300'}`}
          >
            {player.name}
          </Link>
          <span className="rounded border px-1.5 text-[11px] font-bold uppercase tracking-wide" style={{ color: cat.colour, borderColor: cat.colour }}>{cat.leaderLabel}</span>
        </div>
        <p className="text-[13px]">
          {ranked && row.rank !== null ? rankLine(row.rank, view) : t('clubPage.squad.notRanked')}
          {row.state === 'unranked' && row.lastRankedDate && (
            <span className="text-gray-400"> · {t('clubPage.squad.lastRanked', { date: formatDate(lang, row.lastRankedDate, true) })}</span>
          )}
        </p>
      </div>
      <span className="text-display text-right text-[26px] leading-none tabular-nums" aria-label={t('clubPage.squad.score')} style={{ color: ranked ? (row.rank === 1 ? GOLD : '#f1f5f9') : undefined }}>
        {formatScore(row.score)}
      </span>
      <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-4 gap-y-0.5 lg:col-span-1">
        {totals && (
          <dl className="contents" data-squad-totals>
            {Object.entries(totals).map(([key, value]) => (
              <div key={key} className="flex items-baseline gap-1.5 text-[13px]">
                <dt className="text-[#a9b5c6]">{label(key)}</dt>
                <dd className="order-first font-semibold tabular-nums text-white">{v31 ? statValueText(tabId, key, value, true) : value ?? '–'}</dd>
              </div>
            ))}
          </dl>
        )}
        {row.creatorScore !== null && (
          <Link
            to={{ pathname: entityPath('player', player.addressName), search: row.creatorSearch }}
            aria-label={t('clubPage.squad.creatorLabel', { name: player.name, score: formatScore(row.creatorScore) })}
            className={`${LINK} min-w-[44px] text-[13px] text-gray-200 underline`}
          >
            {t('clubPage.squad.creator', { score: formatScore(row.creatorScore) })}
          </Link>
        )}
      </div>
      <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-3 lg:col-span-1 lg:block">
        <span className="block text-[13px] tabular-nums">{t('clubPage.squad.minutes', { minutes: formatGrouped(lang, row.minutes) })}</span>
        <div className="min-w-[10rem] flex-1">
          <ShareBar share={row.share} colour={ranked ? cat.colour : GREY_BAR} />
        </div>
      </div>
    </li>
  );
}

export function SquadSection({ entry, view, totals, v31 }: {
  entry: { squad?: SquadPlayer[]; unscoredPlayers?: number };
  view: string;
  /** Season totals by player address, for the ranked players of this view. */
  totals: Record<string, SquadTotals>;
  v31: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Opening and closing leave the button where it was.
  const button = useRef<HTMLButtonElement>(null);
  const top = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (top.current === null || !button.current) return;
    const moved = button.current.getBoundingClientRect().top - top.current;
    top.current = null;
    if (Math.abs(moved) >= 1) window.scrollBy({ top: moved, behavior: 'instant' });
  }, [open]);
  const squad = squadGroups(entry);
  if (!squad) return null; // an old file without a squad: nothing, no error
  const unscored = unscoredCount(entry);
  return (
    <section className={`${CARD} mb-4`} aria-labelledby="squad-heading">
      <h2 id="squad-heading" className="text-display mb-1 flex flex-wrap items-baseline gap-x-3 t5-h2 text-white">
        {t('clubPage.squad.heading')}
        <span className="text-sm font-normal normal-case tracking-normal text-gray-300">{t('clubPage.squad.players', { count: squad.count })}</span>
      </h2>
      <ul id="squad-list">
        {squadInOrder(entry).map((p, at) => {
          const row = squadRow(p, view);
          return <Row key={p.id} player={p} row={row} view={view} totals={row.state === 'ranked' ? totals[p.addressName] : undefined} v31={v31} folded={!open && at >= PHONE_ROWS} />;
        })}
      </ul>
      {squad.count > PHONE_ROWS && (
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls="squad-list"
          data-squad-more
          className="t5-btn mt-2 w-full md:hidden"
          onClick={() => { top.current = button.current?.getBoundingClientRect().top ?? null; setOpen(o => !o); }}
        >
          {open ? t('clubPage.squad.showFirst', { count: PHONE_ROWS }) : t('clubPage.squad.showAll', { count: squad.count })}
        </button>
      )}
      <p className="mt-3 text-sm text-gray-300">
        {t('clubPage.squad.rule')}
        {unscored > 0 && ` ${t('clubPage.squad.unscored', { count: unscored })}`}
      </p>
    </section>
  );
}
