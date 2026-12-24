// The weights the "How it works" page draws, read from the scores file at build time.
// scripts/make-pages.mjs writes the result to dist/data-derived/how-it-works.json (a few kB);
// the page loads that small file and never scores.json. Nothing here is typed by hand.

export const HOW_IT_WORKS_FILE = 'data-derived/how-it-works.json';

/** The file's categories, in the order the page shows them. */
export const FILE_CATEGORIES = ['club', 'striker', 'creator', 'defender', 'goalkeeper'];

/** The page's category ids (the tab ids) and the file's category each one reads. */
export const PAGE_CATEGORIES = [
  { id: 'clubs', file: 'club' },
  { id: 'strikers', file: 'striker' },
  { id: 'creators', file: 'creator' },
  { id: 'defenders', file: 'defender' },
  { id: 'goalkeepers', file: 'goalkeeper' },
];

function weightsOfList(entries) {
  const first = Array.isArray(entries) ? entries.find(e => Array.isArray(e?.ingredients) && e.ingredients.length) : null;
  if (!first) return null;
  const items = first.ingredients.map(i => ({ key: i?.key, weight: i?.weight }));
  const ok = items.every(i => typeof i.key === 'string' && Number.isFinite(i.weight) && i.weight > 0);
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  return ok && Math.abs(total - 100) < 0.01 ? items : null;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * { rulesVersion, categories: { club: { overall: [{key, weight}], 'champions-league': [...] }, ... } }.
 * "overall" is always there; another view only where its weights differ from the overall view's.
 * A category whose overall weights are missing or do not add up to 100 is left out.
 */
export function deriveHowItWorks(scores) {
  const out = { rulesVersion: typeof scores?.rulesVersion === 'string' ? scores.rulesVersion : null, categories: {} };
  for (const category of FILE_CATEGORIES) {
    const lists = scores?.categories?.[category];
    const overall = weightsOfList(lists?.overall);
    if (!overall) continue;
    const views = { overall };
    for (const [list, entries] of Object.entries(lists)) {
      if (list === 'overall') continue;
      const weights = weightsOfList(entries);
      if (weights && !same(weights, overall)) views[list] = weights;
    }
    out.categories[category] = views;
  }
  return out;
}

/** The weights of one category in one view from the derived file, or null when it has none. */
export function weightsFor(file, category, list = 'overall') {
  const views = file?.categories?.[category];
  return views?.[list] ?? views?.overall ?? null;
}
