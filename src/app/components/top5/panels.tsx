import type { ReactNode } from 'react';
import type { Category, Top5Entry } from './top5Data';
import { formatScore } from './charts';
import { formatWeight, ingredientName, listFromEntryKey } from '../../services/scoresService';
import type { Ingredient, ScoreList } from '../../services/scoresService';
import { SpiderGraph, SpokeNumber } from './SpiderGraph';
import { whyValues } from '../../services/statText';
import { ingredientScaleMax } from '../../services/scoresService';
import { withAlpha } from './categoryColours';
import { formatOneDecimal } from '../../text/format.mjs';
import { pageLanguage, t } from '../../text/text.mjs';

// The two side panels next to the ranked cards.

const MARK = '#9CA3AF';
const TRACK = '#2d2f36';

function Panel({ title, children, live = false }: { title: string; children: ReactNode; live?: boolean }) {
  return (
    <section aria-live={live ? 'polite' : undefined} className="rounded-xl border border-[#2a2c33] bg-[#16181d] p-4">
      <h4 className="text-display mb-3 text-sm text-white">{title}</h4>
      {children}
    </section>
  );
}

/** "Where the top 5 sit": a 0 to 100 scale, a mark at 50 and one dot per row shown. */
export function WherePanel({ entries, category }: { entries: Top5Entry[]; category: Category }) {
  const scored = entries.map((e, i) => ({ e, rank: e.fileRank ?? i + 1 })).filter(x => x.e.top5Score !== null);
  if (scored.length === 0) return null;
  const description = t('wherePanel.description', {
    noun: category.noun,
    items: scored.map(x => t('wherePanel.item', { rank: x.rank, name: x.e.name, score: formatScore(x.e.top5Score) })).join(t('wherePanel.itemSeparator')),
  });
  return (
    <Panel title={t('wherePanel.title', { count: entries.length })}>
      <div role="img" aria-label={description} className="px-2 pb-1 pt-5">
        <div className="relative h-2 rounded-full" style={{ backgroundColor: TRACK }}>
          <span
            className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] text-gray-300"
            aria-hidden="true"
          >
            {t('wherePanel.typical')}
          </span>
          <span
            className="absolute -bottom-1.5 -top-1.5 left-1/2 w-0.5 -translate-x-1/2"
            style={{ backgroundColor: MARK }}
            aria-hidden="true"
          />
          {[...scored].reverse().map(({ e, rank }) => (
            <span
              key={e.key}
              className="absolute top-1/2 rounded-full border-2 border-[#16181d]"
              aria-hidden="true"
              style={{
                left: `${e.top5Score}%`,
                width: rank === 1 ? 16 : 12,
                height: rank === 1 ? 16 : 12,
                transform: 'translate(-50%, -50%)',
                backgroundColor: category.colour,
              }}
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-gray-400" aria-hidden="true">
          <span>0</span>
          <span>100</span>
        </div>
      </div>
      <p className="mt-2 text-sm text-gray-300">
        {t('wherePanel.summary', {
          count: entries.length,
          scores: scored.map(x => formatScore(x.e.top5Score)).join(t('common.listSeparator')),
          noun: category.noun,
        })}
      </p>
    </Panel>
  );
}

export function signed(n: number): string {
  if (n === 0) return t('whyPanel.adjustmentNone');
  return t(n > 0 ? 'whyPanel.adjustmentUp' : 'whyPanel.adjustmentDown', { value: formatOneDecimal(pageLanguage(), Math.abs(n)) });
}

/** "Scores are calculated per 90 minutes." under the list of a player's ingredients (rules v3.1). */
export function PerNinetyNote() {
  return <p className="mt-3 text-xs text-gray-400" data-per-90-note>{t('whyPanel.per90')}</p>;
}

/** The name of a row. Where the real value is shown (rules v3.1) the goals row keeps its full name, "(penalty = ½)", because the value is the rate as scored. */
export function rowName(item: Ingredient, list: ScoreList | null, values: Record<string, string | null> | undefined): string {
  return ingredientName(item, list, !(values && item.key === 'strikerGoals90'));
}

/** What a row of the list says under the ingredient's name: its real value (rules v3.1), then its weight. */
export function weightLine(weight: number, value: string | null | undefined): string {
  return value === undefined || value === null
    ? t('whyPanel.weightOfScore', { weight: formatWeight(weight) })
    : t('whyPanel.valueOfScore', { value, weight: formatWeight(weight) });
}

/**
 * One bar per ingredient (name, real value, weight, score, a grey mark at 50). Used by "Why this score" here and on the player page.
 * `max` is the top of the scale from the file (rules v3.1); without it the bars run 0 to 100 as they always did.
 * `values` are the real values by ingredient key (rules v3.1); without them no value is shown.
 */
export function IngredientBars({ ingredients, list, colour, max, values }: {
  ingredients: Ingredient[]; list: ScoreList | null; colour: string; max?: number; values?: Record<string, string | null>;
}) {
  const top = max ?? 100;
  return (
    <ul className="space-y-3">
      {ingredients.map(item => (
        <li key={item.key}>
          <div className="mb-1 flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-sm leading-tight text-gray-100">{rowName(item, list, values)}</span>
              <span className="block text-xs leading-tight text-gray-400">{weightLine(item.weight, values?.[item.key])}</span>
            </span>
            <span className="text-sm font-bold tabular-nums text-white">{formatOneDecimal(pageLanguage(), item.score)}</span>
          </div>
          <div
            role="meter"
            aria-label={t('whyPanel.meterLabel', { label: ingredientName(item, list), weight: formatWeight(item.weight) })}
            aria-valuemin={0}
            aria-valuemax={top}
            aria-valuenow={item.score}
            aria-valuetext={max === undefined
              ? t('scores.outOf100', { score: formatOneDecimal(pageLanguage(), item.score) })
              : t('scores.outOfMax', { score: formatOneDecimal(pageLanguage(), item.score), max: top })}
            className="relative h-2 rounded-full"
            style={{ backgroundColor: TRACK }}
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, top === 100 ? item.score : (item.score / top) * 100))}%`, backgroundColor: colour }}
            />
            <span
              className="absolute -bottom-1 -top-1 w-0.5 -translate-x-1/2"
              style={{ backgroundColor: MARK, left: `${(50 / top) * 100}%` }}
              aria-hidden="true"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Name chips under the spider graph: choosing one changes which entry is bold. */
function EntryChips({ entries, chosenIndex, onChoose, colour }: { entries: Top5Entry[]; chosenIndex: number; onChoose: (key: string) => void; colour: string }) {
  return (
    <div role="group" aria-label={t('whyPanel.chipsLabel')} className="mt-3 flex flex-wrap gap-2">
      {entries.map((entry, index) => {
        const on = index === chosenIndex;
        return (
          <button
            key={entry.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChoose(entry.key)}
            title={entry.name}
            className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-full border-2 px-3 text-sm text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            style={{ borderColor: on ? colour : '#3a3d46', backgroundColor: on ? withAlpha(colour, 0.22) : 'transparent', fontWeight: on ? 700 : 400 }}
          >
            {on && <span aria-hidden="true" style={{ color: colour }}>✓</span>}
            <span className="truncate">{entry.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** "Why {name} scores {score}": a spider graph of all five (three or more ingredients), otherwise one bar per ingredient. */
export function WhyPanel({ entries, chosenIndex, onChoose, category }: { entries: Top5Entry[]; chosenIndex: number; onChoose: (key: string) => void; category: Category }) {
  const entry = entries[chosenIndex];
  const rank = entry.fileRank ?? chosenIndex + 1;
  const ingredients = entry.ingredients ?? [];
  const title = t('whyPanel.title', { name: entry.name, score: formatScore(entry.top5Score) });
  const list = listFromEntryKey(entry.key);
  const hasAdjustment = entry.clAdjustment !== null && entry.clAdjustment !== undefined;
  const spider = ingredients.length >= 3;
  // Rules v3.1 entries carry their stats block: each row shows its real value, the scale comes from the file,
  // and a player's list says the scores are per 90 minutes. Older files have none of these and look as before.
  const v31 = Boolean(entry.statKeys);
  const max = v31 ? ingredientScaleMax(entry.ingredientMax, ingredients) : undefined;
  const values = v31 ? whyValues(category.id, ingredients, list, entry.statBlock) : undefined;
  const per90 = v31 && category.id !== 'clubs';
  return (
    <Panel title={title} live>
      <p className="sr-only">{t('whyPanel.rankLabel', { rank })}</p>
      {ingredients.length === 0 ? (
        <p className="text-sm text-gray-400">{t('common.noCurrentData')}</p>
      ) : spider ? (
        <>
          <SpiderGraph entries={entries} chosenIndex={chosenIndex} ingredients={ingredients} list={list} colour={category.colour} max={max} />
          <EntryChips entries={entries} chosenIndex={chosenIndex} onChoose={onChoose} colour={category.colour} />
          <ul className="mt-4 space-y-1.5 border-t border-[#2a2c33] pt-3">
            {ingredients.map((item, i) => (
              <li key={item.key} className="flex items-baseline gap-2 text-sm">
                <SpokeNumber n={i + 1} />
                <span className="min-w-0 flex-1 text-gray-100">
                  {rowName(item, list, values)}
                  {values
                    ? <span className="block text-xs text-gray-400">{weightLine(item.weight, values[item.key])}</span>
                    : <span className="text-xs text-gray-400">{` · ${weightLine(item.weight, undefined)}`}</span>}
                </span>
                <span className="font-bold tabular-nums text-white">{formatOneDecimal(pageLanguage(), item.score)}</span>
              </li>
            ))}
          </ul>
          {per90 && <PerNinetyNote />}
        </>
      ) : (
        <>
          <IngredientBars ingredients={ingredients} list={list} colour={category.colour} max={max} values={values} />
          {per90 && <PerNinetyNote />}
        </>
      )}
      {hasAdjustment && (
        <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-[#2a2c33] pt-3 text-sm">
          <span className="text-gray-100">{t('whyPanel.adjustment')}</span>
          <span className="font-bold tabular-nums text-white">{signed(entry.clAdjustment as number)}</span>
        </p>
      )}
      {ingredients.length > 0 && (
        <p className="mt-3 text-sm text-gray-300">
          {max !== undefined
            ? t(`whyPanel.${spider ? 'radarNote' : 'note'}${hasAdjustment ? 'WithAdjustment' : ''}Max`, { role: category.noun, noun: category.noun, max })
            : spider
              ? t(hasAdjustment ? 'whyPanel.radarNoteWithAdjustment' : 'whyPanel.radarNote', { role: category.noun })
              : t(hasAdjustment ? 'whyPanel.noteWithAdjustment' : 'whyPanel.note', { noun: category.noun })}
        </p>
      )}
    </Panel>
  );
}
