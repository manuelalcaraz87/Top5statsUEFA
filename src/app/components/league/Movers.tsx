import { moversFromFile, type Mover } from '../../data/leagueExtras.mjs';
import { FILE_CATEGORY, useScores, type ScoreList } from '../../services/scoresService';
import { formatDayMonth } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { EntityLink } from '../EntityLink';
import type { CategoryId } from '../top5/top5Data';

// The biggest rises and falls in rank among the current top 20, for those who played in the competition's latest round
// (data/leagueExtras.mjs says why a correction can never show here). With nothing to show there is no box at all.

function Side({ rows, label, category, up }: { rows: Mover[]; label: string; category: CategoryId; up: boolean }) {
  if (rows.length === 0) return null;
  const club = category === 'clubs';
  return (
    <div data-movers-side={up ? 'rises' : 'falls'}>
      <h3 className="mt-3 text-[13px] text-[#a9b5c6]">{label}</h3>
      <ul>
        {rows.map(({ entry, rank, before, places }) => (
          <li key={entry.addressName ?? entry.name} className="flex items-center justify-between gap-3 border-t border-[#2a2e35] py-2 first:border-t-0" data-mover>
            <span className="min-w-0">
              <EntityLink kind={club ? 'club' : 'player'} addressName={entry.addressName} role={category} className="break-words font-semibold text-white sm:max-md:inline-flex sm:max-md:min-h-[44px] sm:max-md:min-w-[44px] sm:max-md:items-center">{entry.name}</EntityLink>
              {!club && <span className="block break-words text-[13px] text-[#a9b5c6]">{entry.club}</span>}
            </span>
            <span className="shrink-0 text-right">
              <span className="text-display block text-xl text-[#f1f5f9]" aria-hidden="true">{before} → {rank}</span>
              <span className="sr-only">{t('movers.from', { before, rank })}</span>
              <span className="block text-[12px] text-[#c3cedb]">{t(up ? 'rankMarker.up' : 'rankMarker.down', { places: Math.abs(places) })}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Movers({ category, view }: { category: CategoryId; view: ScoreList }) {
  const { scores } = useScores();
  const movers = moversFromFile(scores, FILE_CATEGORY[category], view);
  if (!movers) return null;
  return (
    <section className="t5-card min-w-0 flex-[1_1_280px] p-5" aria-labelledby="movers-heading" data-movers>
      <h2 id="movers-heading" className="text-display t5-h2 text-white">{t('movers.heading')}</h2>
      <p className="mt-1 text-[13px] text-[#a9b5c6]" data-movers-note>{t('movers.note', { date: formatDayMonth(pageLanguage(), movers.through) })}</p>
      <Side rows={movers.rises} label={t('movers.rises')} category={category} up />
      <Side rows={movers.falls} label={t('movers.falls')} category={category} up={false} />
    </section>
  );
}
