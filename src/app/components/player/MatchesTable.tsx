import { useState } from 'react';
import { Link } from 'react-router';
import { entityPath } from '../../data/addresses.mjs';
import { TABLE_METRICS, leagueCodeOfView, metricsFor, type Category, type ChartMatch, type ClubMatchRow, type MatchRow } from '../../data/playerPage.mjs';
import { formatNumber, formatOneDecimal, formatWeekdayDate } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';

// "Matches": newest first, five rows until "Show all". The table sits in a box
// that scrolls sideways on a phone; nothing else on the page does. A player's
// table has minutes and his numbers; a club's has the competition and points.

const FEW = 5;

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

  const cell = (metric: (typeof columns)[number], m: ChartMatch) => {
    const read = metric.read(m);
    if (read === null || read === undefined) return '–';
    if (metric.kind === 'count') return formatNumber(lang, read as number);
    const r = read as { num: number; den: number };
    return r.den > 0 ? `${formatOneDecimal(lang, (100 * r.num) / r.den)}%` : '–';
  };

  return (
    <section className="rounded-xl border border-[#2a2c33] bg-[#16181d] p-4" aria-labelledby="matches-heading">
      <h2 id="matches-heading" className="text-display mb-3 text-base text-white">{t('playerPage.matches.heading')}</h2>
      {matches.length === 0 ? (
        <p className="text-sm text-gray-400">{t('common.noCurrentData')}</p>
      ) : (
        <>
          <div className="relative overflow-x-auto rounded-lg border border-[#2a2c33]" role="region" aria-label={t('playerPage.matches.scrollLabel')} tabIndex={0}>
            <table className={`w-full text-sm ${isClub ? 'min-w-[560px]' : 'min-w-[640px]'}`}>
              <thead>
                <tr className="border-b border-[#2a2c33] text-left text-xs text-gray-400">
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-normal">{t('playerPage.matches.date')}</th>
                  <th scope="col" className="px-3 py-2 font-normal">{t('playerPage.matches.opponent')}</th>
                  {isClub && <th scope="col" className="px-3 py-2 font-normal">{t('clubPage.matches.competition')}</th>}
                  <th scope="col" className="whitespace-nowrap px-3 py-2 font-normal">{t('playerPage.matches.result')}</th>
                  {isClub
                    ? <th scope="col" className="px-3 py-2 text-right font-normal">{t('clubPage.matches.points')}</th>
                    : <th scope="col" className="px-3 py-2 text-right font-normal">{t('playerPage.matches.minutes')}</th>}
                  {columns.map(c => <th key={c.id} scope="col" className="px-3 py-2 text-right font-normal">{t(`playerPage.metric.${c.id}`)}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map(m => {
                  const leagueCode = leagueCodeOfView(m.competition);
                  const outcome = m.goalsFor > m.goalsAgainst ? 'W' : m.goalsFor < m.goalsAgainst ? 'L' : 'D';
                  const linked = clubAddresses.has(m.opponent.addressName);
                  const missed = !!(m as ChartMatch).didNotPlay;
                  return (
                    <tr key={m.kickoff} className={`border-b border-[#2a2c33] last:border-0 ${missed ? 'bg-[#101216] text-gray-400' : ''}`}>
                      <td className={`whitespace-nowrap px-3 py-2.5 ${missed ? 'text-gray-400' : 'text-gray-200'}`}>{formatWeekdayDate(lang, m.kickoff)}</td>
                      <td className="px-3 py-2.5">
                        {linked
                          ? <Link to={entityPath('club', m.opponent.addressName)} className={`font-medium underline-offset-2 hover:underline ${missed ? 'text-gray-300' : 'text-white'}`}>{m.opponent.name}</Link>
                          : <span className={`font-medium ${missed ? 'text-gray-300' : 'text-white'}`}>{m.opponent.name}</span>}
                        <span className="block text-xs text-gray-400">
                          {t(m.home ? 'playerPage.matches.home' : 'playerPage.matches.away')}
                          {!isClub && leagueCode && ` · ${t(`leagues.${leagueCode}.name`)}`}
                        </span>
                      </td>
                      {isClub && <td className="whitespace-nowrap px-3 py-2.5 text-gray-200">{leagueCode ? t(`leagues.${leagueCode}.name`) : '–'}</td>}
                      <td className={`whitespace-nowrap px-3 py-2.5 tabular-nums ${missed ? 'text-gray-400' : 'text-gray-100'}`}>
                        <span className="sr-only">{t(`form.${outcome === 'W' ? 'won' : outcome === 'D' ? 'drew' : 'lost'}`)} </span>
                        <span aria-hidden="true" className="mr-1.5 font-semibold text-gray-400">{t(`form.${outcome}`)}</span>
                        {formatNumber(lang, m.goalsFor)}–{formatNumber(lang, m.goalsAgainst)}
                      </td>
                      {missed ? (
                        <td colSpan={1 + columns.length} className="px-3 py-2.5 text-right italic text-gray-400">{t('playerPage.matches.didNotPlay')}</td>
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
          {matches.length > FEW && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(v => !v)}
              className="mt-3 min-h-[44px] rounded-lg border border-[#2a2c33] px-4 text-sm font-semibold text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              {all ? t('playerPage.matches.showFewer', { count: FEW }) : t('playerPage.matches.showAll', { count: matches.length })}
            </button>
          )}
        </>
      )}
    </section>
  );
}
