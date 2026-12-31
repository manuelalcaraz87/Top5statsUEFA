import { useMemo } from 'react';
import { raceHistory, raceRows } from '../../data/leagueExtras.mjs';
import { loadClub, loadPlayer, useLoaded } from '../../services/playerData';
import { FILE_CATEGORY, type ScoreList } from '../../services/scoresService';
import { formatDayMonthUtc, formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { CompareChart } from '../compare/CompareChart';
import { seriesStyle } from '../compare/series';
import { CATEGORIES, type CategoryId, type Top5Entry } from '../top5/top5Data';

// The season race's lines: the Top5 Score over the season of the current top five, from each one's own page file (the
// same history their pages draw), in the Compare chart. The text version is a table: a row per day, a column per name.

export function RaceChart({ entries, category: id, view }: { entries: Top5Entry[]; category: CategoryId; view: ScoreList }) {
  const fileCategory = FILE_CATEGORY[id];
  const club = id === 'clubs';
  const addresses = entries.map(e => e.addressName ?? '');
  const histories = useLoaded(
    `race:${view}:${id}:${addresses.join()}`,
    () => Promise.all(addresses.map(address => (address
      ? (club ? loadClub(address) : loadPlayer(address)).then(file => raceHistory(file, fileCategory, view))
      : Promise.resolve([])))),
    0,
  );
  const series = useMemo(
    () => (histories.state === 'ready'
      ? entries.map((e, i) => ({ key: e.addressName ?? e.name, name: e.name, style: seriesStyle(i), history: histories.data[i] ?? [] }))
      : []),
    [histories, entries],
  );

  if (histories.state === 'loading') return <p className="text-sm text-gray-300">{t('common.loading')}</p>;
  if (histories.state !== 'ready') return <p className="text-sm text-gray-300" data-race-error>{t('race.loadError')}</p>;

  const lang = pageLanguage();
  const noun = CATEGORIES[id].label.toLowerCase();
  const table = (
    <div className="sr-only">
      <table data-race-table>
        <caption>{t('race.tableCaption', { category: noun })}</caption>
        <thead>
          <tr>
            <th scope="col">{t('race.date')}</th>
            {series.map(s => <th key={s.key} scope="col">{s.name}</th>)}
          </tr>
        </thead>
        <tbody>
          {raceRows(series.map(s => s.history)).map(row => (
            <tr key={row.day}>
              <th scope="row">{formatDayMonthUtc(lang, Date.parse(`${row.day}T00:00:00Z`))}</th>
              {row.scores.map((score, i) => <td key={series[i].key}>{score === null ? t('race.notRanked') : formatOneDecimal(lang, score)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return <CompareChart series={series} roleNoun={CATEGORIES[id].noun} textVersion={table} />;
}
