// The words and numbers of the rules v3.1 stats block, in one place: the label of a stat key (full or short),
// a value as text, and the real value "Why this score" shows beside an ingredient.
import { ingredientName } from './scoresService';
import { cardStatKeys, formatStatValue, whyStatKey } from '../data/statsV31.mjs';
import { formatFixed, formatGrouped } from '../text/format.mjs';
import { pageLanguage, tryText } from '../text/text.mjs';

type Block = Record<string, string | number | null> | null | undefined;

/** The label of a stat key on a card (`short`: the short form for tight spaces, when there is one). `tabId` is clubs, strikers, ... */
export function statLabel(tabId: string, key: string, short = false): string {
  return (short ? tryText(`statsV31Short.${tabId}.${key}`) : null) ?? tryText(`statsV31.${tabId}.${key}`) ?? key;
}

/** A value of the stats block as text; `grouped` puts a thousands separator in counts of 1,000 and over. */
export function statValueText(tabId: string, key: string, value: string | number | null | undefined, grouped = false): string {
  const language = pageLanguage();
  return formatStatValue(key, value, statLabel(tabId, key), (n: number, digits: number) => formatFixed(language, n, digits),
    grouped ? (n: number) => formatGrouped(language, n) : undefined);
}

/** The keys of a block a card shows, in the file's order. */
export function cardKeys(category: string, stats: Block): string[] {
  return cardStatKeys(category, stats);
}

/**
 * The real value of an ingredient for the "Why this score" list: its number from the stats block as text
 * (a dash when the file has none), or null when the site has no number to show for that ingredient (an older file).
 */
export function whyValueText(tabId: string, ingredientKey: string, label: string, stats: Block): string | null {
  const key = whyStatKey(ingredientKey);
  if (!key || !stats || !(key in stats)) return null;
  const language = pageLanguage();
  return formatStatValue(key, stats[key], label, (n: number, digits: number) => formatFixed(language, n, digits));
}

/**
 * The real value of every ingredient for the "Why this score" list, by ingredient key, from a rules v3.1 stats block.
 * undefined when there is no block to read (an older file): the list then looks as it always did.
 */
export function whyValues(
  tabId: string, ingredients: { key: string; label: string }[], list: Parameters<typeof ingredientName>[1], stats: Block,
): Record<string, string | null> | undefined {
  if (!stats) return undefined;
  const out: Record<string, string | null> = {};
  for (const item of ingredients) out[item.key] = whyValueText(tabId, item.key, ingredientName(item, list), stats);
  return out;
}
