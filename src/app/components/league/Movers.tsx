import { moversNote, type Mover } from '../../data/movers.mjs';
import { useMovers } from '../../services/moversData';
import { FILE_CATEGORY, useScores, type ScoreList } from '../../services/scoresService';
import { pageLanguage, t } from '../../text/text.mjs';
import { EntityLink } from '../EntityLink';
import type { CategoryId } from '../top5/top5Data';

// The biggest rises and falls in rank, and who is new to the ranking, among the top 20 who played in the window of
// movers.json (data/movers.mjs). With nothing to show there is no box at all.

function Side({ rows, label, category, side }: { rows: Mover[]; label: string; category: CategoryId; side: 'rises' | 'falls' | 'new' }) {
  if (rows.length === 0) return null;
  const club = category === 'clubs';
  return (
    <div data-movers-side={side}>
      <h3 className="mt-3 text-[13px] text-[#a9b5c6]">{label}</h3>
      <ul>
        {rows.map(entry => { const { rank, before } = entry; return (
          <li key={entry.addressName} className="flex items-center justify-between gap-3 border-t border-[#2a2e35] py-2 first:border-t-0" data-mover>
            <span className="min-w-0">
              <EntityLink kind={club ? 'club' : 'player'} addressName={entry.addressName} role={category} className="break-words font-semibold text-white">{entry.name}</EntityLink>
              {!club && <span className="block break-words text-[13px] text-[#a9b5c6]">{entry.club}</span>}
            </span>
            <span className="shrink-0 text-right">
              <span className="text-display block text-xl text-[#f1f5f9]" aria-hidden="true">{before === null ? rank : `${before} → ${rank}`}</span>
              <span className="sr-only">{before === null ? t('movers.at', { rank }) : t('movers.from', { before, rank })}</span>
              {before !== null && <span className="block text-[12px] text-[#c3cedb]">{t(side === 'rises' ? 'rankMarker.up' : 'rankMarker.down', { places: Math.abs(before - rank) })}</span>}
            </span>
          </li>
        ); })}
      </ul>
    </div>
  );
}

export function Movers({ category, view }: { category: CategoryId; view: ScoreList }) {
  const { scores } = useScores();
  const movers = useMovers(scores?.generatedAt, view, FILE_CATEGORY[category]);
  if (!movers) return null;
  return (
    <section className="t5-card min-w-0 flex-[1_1_280px] p-5" aria-labelledby="movers-heading" data-movers>
      <h2 id="movers-heading" className="text-display t5-h2 text-white">{t('movers.heading')}</h2>
      <p className="mt-1 text-[13px] text-[#a9b5c6]" data-movers-note>{moversNote(pageLanguage(), movers, t)}</p>
      <Side rows={movers.rises} label={t('movers.rises')} category={category} side="rises" />
      <Side rows={movers.falls} label={t('movers.falls')} category={category} side="falls" />
      <Side rows={movers.added} label={t('movers.new')} category={category} side="new" />
    </section>
  );
}
