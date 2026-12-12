import type { ReactNode } from 'react';
import type { Category, Top5Entry } from './top5Data';
import { formatScore } from './charts';
import { formatWeight, ingredientName, listFromEntryKey } from '../../services/scoresService';
import type { Ingredient, ScoreList } from '../../services/scoresService';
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
  const scored = entries.map((e, i) => ({ e, rank: i + 1 })).filter(x => x.e.top5Score !== null);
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

/** One bar per ingredient (name, weight, score, a grey mark at 50). Used by "Why this score" here and on the player page. */
export function IngredientBars({ ingredients, list, colour }: { ingredients: Ingredient[]; list: ScoreList | null; colour: string }) {
  return (
    <ul className="space-y-3">
      {ingredients.map(item => (
        <li key={item.key}>
          <div className="mb-1 flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-sm leading-tight text-gray-100">{ingredientName(item, list, true)}</span>
              <span className="block text-xs leading-tight text-gray-400">{t('whyPanel.weightOfScore', { weight: formatWeight(item.weight) })}</span>
            </span>
            <span className="text-sm font-bold tabular-nums text-white">{formatOneDecimal(pageLanguage(), item.score)}</span>
          </div>
          <div
            role="meter"
            aria-label={t('whyPanel.meterLabel', { label: ingredientName(item, list), weight: formatWeight(item.weight) })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={item.score}
            aria-valuetext={t('scores.outOf100', { score: formatOneDecimal(pageLanguage(), item.score) })}
            className="relative h-2 rounded-full"
            style={{ backgroundColor: TRACK }}
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, item.score))}%`, backgroundColor: colour }}
            />
            <span
              className="absolute -bottom-1 -top-1 left-1/2 w-0.5 -translate-x-1/2"
              style={{ backgroundColor: MARK }}
              aria-hidden="true"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** "Why this score": one bar per ingredient of the chosen row, with a mark at 50. */
export function WhyPanel({ entry, rank, category }: { entry: Top5Entry; rank: number; category: Category }) {
  const ingredients = entry.ingredients ?? [];
  const title = t('whyPanel.title', { name: entry.name, score: formatScore(entry.top5Score) });
  const list = listFromEntryKey(entry.key);
  const hasAdjustment = entry.clAdjustment !== null && entry.clAdjustment !== undefined;
  return (
    <Panel title={title} live>
      <p className="sr-only">{t('whyPanel.rankLabel', { rank })}</p>
      {ingredients.length === 0 ? (
        <p className="text-sm text-gray-400">{t('common.noCurrentData')}</p>
      ) : (
        <IngredientBars ingredients={ingredients} list={list} colour={category.colour} />
      )}
      {hasAdjustment && (
        <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-[#2a2c33] pt-3 text-sm">
          <span className="text-gray-100">{t('whyPanel.adjustment')}</span>
          <span className="font-bold tabular-nums text-white">{signed(entry.clAdjustment as number)}</span>
        </p>
      )}
      {ingredients.length > 0 && (
        <p className="mt-3 text-sm text-gray-300">
          {t(hasAdjustment ? 'whyPanel.noteWithAdjustment' : 'whyPanel.note', { noun: category.noun })}
        </p>
      )}
    </Panel>
  );
}
