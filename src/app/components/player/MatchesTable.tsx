import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { entityPath } from '../../data/addresses.mjs';
import { TABLE_METRICS, leagueCodeOfView, metricsFor, type Category, type ChartMatch, type ClubMatchRow, type MatchRow } from '../../data/playerPage.mjs';
import { formatNumber, formatOneDecimal, formatWeekdayDate } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';

// "Matches": newest first, five rows until "Show all". A player's table has
// minutes and their numbers; a club's has the competition and points.
// Under 768 px the date (and a club's competition) moves under the opponent.
// A club's table then fits; a player's scrolls sideways with that column fixed,
// showing whole columns only, with a fade while there is more to the right.
// The widths are in redesign.css (.t5-matches).

const FEW = 5;

/** A column's heading: a short word on a phone, the full one spoken and shown from 768 px. */
function Head({ id, full }: { id: string; full: string }) {
  const short = t(`playerPage.matches.short.${id}`);
  return (
    <>
      <span className="md:hidden" aria-hidden="true">{short}</span>
      <span className="max-md:sr-only">{full}</span>
    </>
  );
}

/** Whether a box scrolls sideways at all, and whether there is more to its right. */
function useSideScroll(changes: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState({ scrolls: false, more: false });
  const measure = () => {
    const box = ref.current;
    if (!box) return;
    const scrolls = box.scrollWidth - box.clientWidth > 1;
    const more = scrolls && box.scrollLeft + box.clientWidth < box.scrollWidth - 1;
    setState(was => (was.scrolls === scrolls && was.more === more ? was : { scrolls, more }));
  };
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const watcher = new ResizeObserver(measure);
    watcher.observe(box);
    if (box.firstElementChild) watcher.observe(box.firstElementChild);
    measure();
    return () => watcher.disconnect();
  }, [changes]);
  return { ref, measure, ...state };
}

export function MatchesTable({ category, matches, clubAddresses }: {
  /** A player's role, or "club" for a club's own page. */
  category: Category | 'club';
  /** The matches shown, oldest first. */
  matches: (MatchRow | ClubMatchRow)[];
  /** addressName of every club that has a page; others are shown as plain text. */
  clubAddresses: Set<string>;
}) {
  const [all, setAll] = useState(false);
  const lang = pageLanguage();
  const isClub = category === 'club';
  const columns = isClub ? [] : TABLE_METRICS[category].map(id => metricsFor(category).find(m => m.id === id)!);
  const newestFirst = [...matches].reverse();
  const rows = all ? newestFirst : newestFirst.slice(0, FEW);
  const side = useSideScroll(rows.length);

  const cell = (metric: (typeof columns)[number], m: ChartMatch) => {
    const read = metric.read(m);
    if (read === null || read === undefined) return '–';
    if (metric.kind === 'count') return formatNumber(lang, read as number);
    const r = read as { num: number; den: number };
    return r.den > 0 ? `${formatOneDecimal(lang, (100 * r.num) / r.den)}%` : '–';
  };

  return (
    <section className="t5-card p-3 md:p-4" aria-labelledby="matches-heading">
      <h2 id="matches-heading" className="text-display mb-3 t5-h2 text-white">{t('playerPage.matches.heading')}</h2>
      {matches.length === 0 ? (
        <p className="text-sm text-gray-400">{t('common.noCurrentData')}</p>
      ) : (
        <>
          <div className="t5-fade" data-more={side.more || undefined}>
          <div
            ref={side.ref}
            onScroll={side.measure}
            className={`t5-table-box t5-matches ${isClub ? 't5-matches-club' : 't5-matches-player'}`}
            style={{ '--total': 2 + columns.length } as CSSProperties}
            role="region"
            aria-label={t(side.scrolls ? 'playerPage.matches.scrollLabel' : 'playerPage.matches.heading')}
            tabIndex={0}
          >
            <table className={`w-full text-sm ${isClub ? 'md:min-w-[560px]' : 'md:min-w-[640px]'}`}>
              <thead>
                <tr className="border-b border-[#2a2e35] text-left text-xs text-gray-400">
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-normal max-md:hidden">{t('playerPage.matches.date')}</th>
                  <th scope="col" className="t5-match-who px-3 py-2 font-normal">
                    <span className="md:hidden">{t('playerPage.matches.date')} · </span>
                    {t('playerPage.matches.opponent')}
                  </th>
                  {isClub && <th scope="col" className="px-3 py-2 font-normal max-md:hidden">{t('clubPage.matches.competition')}</th>}
                  <th scope="col" className="t5-match-col t5-match-result px-3 py-2 font-normal md:whitespace-nowrap">
                    {isClub ? t('playerPage.matches.result') : <Head id="result" full={t('playerPage.matches.result')} />}
                  </th>
                  {isClub
                    ? <th scope="col" className="t5-match-col t5-match-points px-3 py-2 text-right font-normal">{t('clubPage.matches.points')}</th>
                    : <th scope="col" className="t5-match-col px-3 py-2 text-right font-normal"><Head id="minutes" full={t('playerPage.matches.minutes')} /></th>}
                  {columns.map(c => <th key={c.id} scope="col" className="t5-match-col px-3 py-2 text-right font-normal"><Head id={c.id} full={t(`playerPage.metric.${c.id}`)} /></th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map(m => {
                  const leagueCode = leagueCodeOfView(m.competition);
                  const outcome = m.goalsFor > m.goalsAgainst ? 'W' : m.goalsFor < m.goalsAgainst ? 'L' : 'D';
                  const linked = clubAddresses.has(m.opponent.addressName);
                  const missed = !!(m as ChartMatch).didNotPlay;
                  return (
                    <tr key={m.kickoff} className={`border-b border-[#2a2e35] last:border-0 ${missed ? 'bg-[#101216] text-gray-400' : ''}`}>
                      <td className={`whitespace-nowrap px-3 py-2.5 max-md:hidden ${missed ? 'text-gray-400' : 'text-gray-200'}`}>{formatWeekdayDate(lang, m.kickoff)}</td>
                      <td className={`t5-match-who px-3 py-2.5 ${missed ? 'bg-[#101216]' : ''}`}>
                        <span className={`block text-xs md:hidden ${missed ? 'text-gray-400' : 'text-gray-300'}`}>{formatWeekdayDate(lang, m.kickoff)}</span>
                        {linked
                          ? <Link to={entityPath('club', m.opponent.addressName)} className={`t5-name font-medium underline-offset-2 hover:underline ${missed ? 'text-gray-300' : 'text-white'}`}>{m.opponent.name}</Link>
                          : <span className={`font-medium ${missed ? 'text-gray-300' : 'text-white'}`}>{m.opponent.name}</span>}
                        <span className="block text-xs text-gray-400">
                          {t(m.home ? 'playerPage.matches.home' : 'playerPage.matches.away')}
                          {!isClub && leagueCode && ` · ${t(`leagues.${leagueCode}.name`)}`}
                          {isClub && leagueCode && <span className="md:hidden"> · {t(`leagues.${leagueCode}.name`)}</span>}
                        </span>
                      </td>
                      {isClub && <td className="whitespace-nowrap px-3 py-2.5 text-gray-200 max-md:hidden">{leagueCode ? t(`leagues.${leagueCode}.name`) : '–'}</td>}
                      <td className={`whitespace-nowrap px-3 py-2.5 tabular-nums ${missed ? 'text-gray-400' : 'text-gray-100'}`}>
                        <span className="sr-only">{t(`form.${outcome === 'W' ? 'won' : outcome === 'D' ? 'drew' : 'lost'}`)} </span>
                        <span aria-hidden="true" className="mr-1.5 font-semibold text-gray-400">{t(`form.${outcome}`)}</span>
                        {formatNumber(lang, m.goalsFor)}–{formatNumber(lang, m.goalsAgainst)}
                      </td>
                      {missed ? (
                        <td colSpan={1 + columns.length} className="px-3 py-2.5 text-right italic text-gray-400"><span className="t5-match-dnp">{t('playerPage.matches.didNotPlay')}</span></td>
                      ) : (
                        <>
                          <td className="px-3 py-2.5 text-right tabular-nums text-gray-100">
                            {formatNumber(lang, 'points' in m ? m.points : (m as MatchRow).minutes)}
                          </td>
                          {columns.map(c => <td key={c.id} className="px-3 py-2.5 text-right tabular-nums text-gray-100">{cell(c, m)}</td>)}
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </div>
          {matches.length > FEW && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(v => !v)}
              className="t5-btn mt-3"
            >
              {all ? t('playerPage.matches.showFewer', { count: FEW }) : t('playerPage.matches.showAll', { count: matches.length })}
            </button>
          )}
        </>
      )}
    </section>
  );
}
