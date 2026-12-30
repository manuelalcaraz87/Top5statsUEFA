import { compareRows, duelLead, sharedIngredients, type CompareCategory, type CompareRow, type DuelLead } from '../../data/compare.mjs';
import { displayIngredientScore, formatWeight, ingredientName, type ScoreList } from '../../services/scoresService';
import { formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';
import { NoCurrentData } from '../NoCurrentData';
import { CARD } from '../player/PageParts';
import { PerNinetyNote, rowName } from '../top5/panels';
import { SpiderGraph, SpokeNumber } from '../top5/SpiderGraph';
import { Legend, cellText, rowLabel, type Chosen } from './CompareParts';
import { LineSample, seriesStyle } from './series';

// Two names head to head: the ingredients behind the score as paired bars, then the season numbers row by row, the
// leading side marked in each row. (Three or four names keep the graph and the table of CompareParts.)

/** One side's figure: the leader is bold with a check mark, a tie has an equals sign; both are said in words to a screen reader. */
function Figure({ text, name, lead, side, note, end }: { text: string; name: string; lead: DuelLead; side: 'a' | 'b'; note?: string | null; end?: boolean }) {
  const wins = lead === side;
  const tie = lead === 'tie';
  return (
    <p className={`min-w-0 ${end ? 'text-right' : ''}`} data-side={side} data-best={wins ? 'true' : undefined}>
      <span className="sr-only">{name}: </span>
      <span className={`inline-flex items-baseline gap-1 rounded-md px-1.5 py-0.5 tabular-nums ${wins ? 'bg-white/15 font-bold text-white' : 'text-gray-200'}`}>
        {(wins || tie) && <span aria-hidden="true">{wins ? '✓' : '='}</span>}
        <span data-value>{text}</span>
        {(wins || tie) && <span className="sr-only"> ({t(wins ? 'comparePage.table.best' : 'comparePage.duel.tie')})</span>}
      </span>
      {note && <span className="block px-1.5 text-xs tabular-nums text-[#a9b5c6]" data-note>{note}</span>}
    </p>
  );
}

/** One half of a pair of bars: the left one runs from the middle leftwards, the right one rightwards. The mark is 50. */
function Bar({ score, colour, mirrored }: { score: number | null; colour: string; mirrored?: boolean }) {
  return (
    <span aria-hidden="true" className="relative h-2.5 min-w-0 rounded-full bg-[#2d2f36]">
      <span className={`absolute inset-y-0 rounded-full ${mirrored ? 'right-0' : 'left-0'}`} style={{ width: `${Math.min(100, Math.max(0, score ?? 0))}%`, backgroundColor: colour }} />
      <span className="absolute -inset-y-0.5 left-1/2 w-px bg-[#9CA3AF]" />
    </span>
  );
}

export function CompareDuel({ chosen, category, view, noun, v31 }: { chosen: Chosen[]; category: CompareCategory; view: string; noun: string; v31: boolean }) {
  const lang = pageLanguage();
  const list = view as ScoreList;
  const rows = compareRows(category, chosen.map(c => c.column), { v31, display: displayIngredientScore });
  const texts = (row: CompareRow) => row.values.map(v => cellText(row, v, category, v31));
  const stats = rows.filter(r => r.section === 'card');
  const drawn = chosen.filter(c => c.column.state !== 'none');
  const axes = sharedIngredients(drawn.map(c => c.column));
  const styles = chosen.map(c => seriesStyle(c.index));
  const description = t('comparePage.spider.description', {
    names: drawn.map(c => c.column.name).join(t('common.listSeparator')),
    values: axes.map(axis => t('comparePage.spider.axis', {
      axis: ingredientName(axis, list),
      scores: drawn.map(c => {
        const item = c.column.ingredients.find(i => i.key === axis.key);
        return t('comparePage.spider.axisScore', { name: c.column.name, score: formatOneDecimal(lang, item ? displayIngredientScore(item.score, c.column.ingredientMax) : 0) });
      }).join(t('common.listSeparator')),
    })).join('; '),
  });

  return (
    <div data-compare-duel>
      <section className={`${CARD} mb-4 min-w-0`} aria-labelledby="compare-spider-heading">
        <h2 id="compare-spider-heading" className="text-display mb-3 t5-h2 text-white">{t('comparePage.spider.heading')}</h2>
        <Legend chosen={drawn} />
        {axes.length === 0 ? <NoCurrentData compact /> : (
          <div className={axes.length >= 3 ? 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center' : ''}>
            {axes.length >= 3 && (
              <div className="mx-auto w-full max-w-[420px]">
                <SpiderGraph
                  ingredients={axes}
                  list={list}
                  description={description}
                  overlay={drawn.map(c => ({ key: c.column.addressName, name: c.column.name, style: seriesStyle(c.index), ingredients: c.column.ingredients, max: c.column.ingredientMax }))}
                />
              </div>
            )}
            <ol aria-label={t('comparePage.spider.axesLabel')} className="min-w-0 space-y-4">
              {axes.map((axis, i) => {
                const row = rows.find(r => r.id === `score:${axis.key}`)!;
                const value = rows.find(r => r.id === `value:${axis.key}`);
                const shown = texts(row);
                const notes = value ? texts(value) : null;
                const lead = duelLead(row.values, shown, false);
                return (
                  <li key={axis.key} data-row={row.id} data-lead={lead}>
                    <p className="mb-1.5 flex flex-wrap items-baseline justify-center gap-x-2 text-center text-sm text-gray-100">
                      {axes.length >= 3 && <SpokeNumber n={i + 1} />}
                      <span>{rowName(axis, list, notes ? {} : undefined)}</span>
                      <span className="text-xs text-[#a9b5c6]">{formatWeight(axis.weight)}</span>
                    </p>
                    <div className="grid grid-cols-2 gap-x-2">
                      {chosen.map((c, side) => <Bar key={c.column.addressName} score={row.values[side] as number | null} colour={styles[side].colour} mirrored={side === 0} />)}
                    </div>
                    <div className="mt-1 grid grid-cols-2 gap-x-2 text-sm">
                      {chosen.map((c, side) => <Figure key={c.column.addressName} text={shown[side]} name={c.column.name} lead={lead} side={side === 0 ? 'a' : 'b'} note={notes && notes[side]} end={side === 1} />)}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
        {v31 && category !== 'clubs' && axes.length > 0 && <PerNinetyNote />}
        {axes.length > 0 && <p className="mt-3 text-xs text-gray-400" data-tougher-note>{t(category === 'clubs' ? 'comparePage.duel.tougherClubs' : 'whyPanel.tougher')}</p>}
        <p className="mt-3 text-xs text-gray-400">{axes.length >= 3 ? t('whyPanel.radarNote', { role: noun }) : t('whyPanel.note', { noun })}</p>
      </section>

      {stats.length > 0 && (
        <section className={`${CARD} mb-4 min-w-0`} aria-labelledby="compare-table-heading">
          <h2 id="compare-table-heading" className="text-display mb-1 t5-h2 text-white">{t('comparePage.table.section.card')}</h2>
          <p className="mb-3 text-xs text-gray-400">{t('comparePage.duel.marked')}{stats.some(r => r.fewerIsBetter) && ` ${t('comparePage.table.fewerNote')}`}</p>
          <div aria-hidden="true" className="grid grid-cols-2 gap-3 pb-2 text-sm font-bold text-white">
            {chosen.map((c, side) => (
              <p key={c.column.addressName} className={`flex min-w-0 flex-wrap items-center gap-x-2 ${side === 1 ? 'justify-end text-right' : ''}`}>
                <LineSample style={styles[side]} width={26} />
                <span className="min-w-0 break-words">{c.column.name}</span>
              </p>
            ))}
          </div>
          <ul>
            {stats.map(row => {
              const shown = texts(row);
              const lead = row.marked ? duelLead(row.values, shown, row.fewerIsBetter) : 'none';
              return (
                // The label is read first; on a wide screen it is drawn between the two figures.
                <li key={row.id} className="grid grid-cols-2 items-center gap-x-3 gap-y-0.5 border-t border-[#2a2e35] py-2 text-base sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_minmax(0,1fr)]" data-row={row.id} data-lead={lead}>
                  <p className="col-span-2 min-w-0 text-center text-[13px] text-[#c3cedb] sm:order-2 sm:col-span-1 sm:text-sm">{rowLabel(row, category, view, chosen, v31)}</p>
                  <div className="min-w-0 sm:order-1"><Figure text={shown[0]} name={chosen[0].column.name} lead={lead} side="a" /></div>
                  <div className="min-w-0 sm:order-3"><Figure text={shown[1]} name={chosen[1].column.name} lead={lead} side="b" end /></div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
