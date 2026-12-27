import { Link } from 'react-router';
import { compareLink } from '../../data/compare.mjs';
import { topListView } from '../../data/listSize.mjs';
import { EntityLink } from '../EntityLink';
import { ScoreChip } from './charts';
import { Disclosure } from './Disclosure';
import { COMPARE_LINK } from './RankedCards';
import { RankMarker, formatCell } from './shared';
import { statColumns, type Category, type Top5Entry } from './top5Data';
import { t } from '../../text/text.mjs';

// The whole list of a player category (the top 20 the scores file holds) as one compact table under the five cards.
// Closed at first, but always in the page's HTML. Ranks, order, stats and labels come straight from the file, as on the cards.

// The first two columns stay put while the rest scrolls sideways on a phone.
const RANK_WIDTH = 'w-[3.5rem] min-w-[3.5rem] max-w-[3.5rem]';
const NAME_AT = 'left-[3.5rem]';
const stickyHead = 'sticky z-20 bg-[#16181d]';
const stickyCell = 'sticky bg-[#111111] group-hover:bg-[#191919]';
const EDGE = 'shadow-[1px_0_0_#2a2c33]';

export function TopList({ category, entries, compareView }: { category: Category; entries: Top5Entry[]; compareView: string }) {
  const view = topListView(entries.length);
  if (!view.button) return null;
  const { columns, rows, v31 } = statColumns(category, entries);
  const count = entries.length;
  const label = category.label;
  return (
    <Disclosure
      name="top-list"
      label={open => { const v = topListView(count, open); return t(v.labelKey, { count: v.labelCount }); }}
    >
      {/* "relative" makes this box the place the screen-reader-only text is measured from, so none of it can widen the page. */}
      <div
        role="region"
        aria-label={t('topList.region', { category: label, count })}
        tabIndex={0}
        data-top-list-box
        className="relative overflow-x-auto rounded-lg border border-[#2a2c33] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <table className="w-full min-w-[56rem] border-collapse text-left">
          <caption className="sr-only">{t('topList.caption', { category: label, count })}</caption>
          <thead>
            <tr className="border-b border-[#2a2c33] bg-[#16181d] text-xs text-gray-300">
              <th scope="col" className={`${stickyHead} left-0 ${RANK_WIDTH} px-2 py-3 text-center font-normal`}>
                <span aria-hidden="true">{t('table.rank')}</span>
                <span className="sr-only">{t('topList.rank')}</span>
              </th>
              <th scope="col" className={`${stickyHead} ${NAME_AT} ${EDGE} w-[10rem] min-w-[10rem] px-3 py-3 font-normal`}>{t('topList.player')}</th>
              <th scope="col" className="px-3 py-3 font-normal">{t('topList.club')}</th>
              <th scope="col" className="px-3 py-3 text-center font-normal">{t('common.topScore')}</th>
              {columns.map(column => (
                <th key={column.key} scope="col" className="px-3 py-3 text-right font-normal" title={column.label}>{column.label}</th>
              ))}
              <th scope="col" className="px-3 py-3 font-normal">{t('common.opponentsFaced')}</th>
              <th scope="col" className="px-3 py-3 font-normal"><span className="sr-only">{t('compare.button')}</span></th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, index) => {
              const rank = entry.fileRank ?? index + 1;
              return (
                <tr key={entry.key} data-top-list-row className="group border-b border-[#23252b] last:border-b-0 hover:bg-white/5">
                  <td className={`${stickyCell} left-0 z-20 ${RANK_WIDTH} px-2 py-3.5 text-center`}>
                    <span className="relative inline-block">
                      <span
                        className="text-display inline-block min-w-[1.75rem] rounded-md px-1.5 text-center text-base text-gray-300"
                        style={rank === 1 ? { outline: '1px solid #f4c95d' } : undefined}
                      >
                        {rank}
                      </span>
                      <RankMarker entry={entry} category={category} rank={rank} />
                    </span>
                  </td>
                  <th scope="row" className={`${stickyCell} z-10 ${NAME_AT} ${EDGE} w-[10rem] min-w-[10rem] max-w-[10rem] px-3 py-3.5 text-sm font-semibold text-white`}>
                    <EntityLink kind="player" addressName={entry.addressName} role={category.id} className="line-clamp-2 break-words">{entry.name}</EntityLink>
                  </th>
                  <td className="min-w-[8rem] px-3 py-3.5 text-sm text-gray-200">
                    <EntityLink kind="club" addressName={entry.clubAddressName} className="line-clamp-2 break-words">{entry.club}</EntityLink>
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <ScoreChip score={entry.top5Score} colour={category.colour} gold={rank === 1} fewMatches={entry.fewMatches ? 'player' : undefined} />
                  </td>
                  {columns.map((column, i) => (
                    <td key={column.key} className="whitespace-nowrap px-3 py-3.5 text-right text-sm tabular-nums text-gray-100">
                      {formatCell(category.id, column, rows[index][i], v31)}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-3 py-3.5 text-sm text-gray-100">{entry.opponentsFaced?.label ?? '–'}</td>
                  <td className="px-3 py-3.5">
                    {entry.addressName && (
                      <Link
                        to={compareLink({ category: category.id, view: compareView, names: [entry.addressName] })}
                        aria-label={t('compare.buttonLabel', { name: entry.name })}
                        data-top-list-compare
                        className={COMPARE_LINK}
                      >
                        {t('compare.button')}
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Disclosure>
  );
}
