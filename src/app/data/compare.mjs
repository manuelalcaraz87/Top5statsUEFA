// The compare page's rules that need no screen: what the address says, how a name is searched for,
// which names can be compared in a category, how one page file becomes a column, and which value in a
// row is the best one. Plain JavaScript so Node tests can import it (tests/compare-test.mjs).

import { infoPath, publicPath } from './addresses.mjs';
import { CATEGORY_OF_TAB, STAT_KEYS, VIEWS, rolesOf, viewSlug } from './playerPage.mjs';
import { LOWER_IS_BETTER, cardStatKeys, whyStatKey } from './statsV31.mjs';

// ── The address ─────────────────────────────────────────────────────────────
// /compare/?t=strikers&c=overall&p=raphinha-1496,lamine-yamal-386828
//   t  the category, as the lists' address words in English (the same in both languages, so the language
//      switch can keep the parameters as they are)
//   c  the competition view, the same words as ?c= on a player's page ("overall" for all competitions)
//   p  two to four address names, separated by commas

/** The categories, in the order of the control. Each is the id of a list's tab. */
export const COMPARE_CATEGORIES = ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'];
export const DEFAULT_CATEGORY = 'clubs';

export const MIN_NAMES = 2;
export const MAX_NAMES = 4;
/** An address may name more than four (some may turn out to be invalid); no more than this many are even looked at. */
export const MAX_PARSED_NAMES = 8;

const SAFE_NAME = /^[a-z0-9-]{1,80}$/;

/** "clubs" -> "club"; every other category is about players. */
export function kindOfCategory(category) {
  return category === 'clubs' ? 'club' : 'player';
}

/** The competition view a ?c= word names: "overall" for a missing, empty or unknown word. */
export function compareView(word) {
  return VIEWS.find(v => v !== 'overall' && viewSlug(v) === word) ?? 'overall';
}

/** The ?c= word of a view as the compare address writes it. */
export function compareViewWord(view) {
  return viewSlug(view) || 'overall';
}

/**
 * What an address says: { category, view, names }. Never fails: an unknown category becomes the default, an
 * unknown competition becomes "overall", and a name that is not a safe address name, or is a repeat, is left out.
 * Whether a name exists and fits the category is decided later, from the data.
 */
export function parseCompareSearch(search) {
  const params = new URLSearchParams(typeof search === 'string' ? search : '');
  const category = COMPARE_CATEGORIES.includes(params.get('t')) ? params.get('t') : DEFAULT_CATEGORY;
  const view = compareView(params.get('c'));
  const names = [];
  for (const raw of (params.get('p') ?? '').split(',')) {
    const name = raw.trim();
    if (SAFE_NAME.test(name) && !names.includes(name)) names.push(name);
    if (names.length >= MAX_PARSED_NAMES) break;
  }
  return { category, view, names };
}

/** The address search for a selection ("?t=strikers&c=overall&p=a,b"); the p part is left out with no names. */
export function writeCompareSearch({ category, view, names }) {
  const kept = names.filter(n => SAFE_NAME.test(n)).slice(0, MAX_PARSED_NAMES);
  const parts = [`t=${category}`, `c=${compareViewWord(view)}`];
  if (kept.length) parts.push(`p=${kept.map(encodeURIComponent).join(',')}`);
  return `?${parts.join('&')}`;
}

/** Where a "Compare" button goes: the compare page with this selection chosen. `path` is inside the language (no /es/). */
export function compareLink({ category, view, names }, language) {
  return { pathname: infoPath('compare', language), search: writeCompareSearch({ category, view, names }) };
}

/** The same as a full public address (with the language's prefix), for tests and for the page's head. */
export function compareHref(selection, language) {
  const { pathname, search } = compareLink(selection, language);
  return publicPath(pathname, language) + search;
}

// ── Searching by name ───────────────────────────────────────────────────────

const LETTERS = { ø: 'o', ł: 'l', đ: 'd', ð: 'd', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', þ: 'th' };

/** A name as it is compared when searching: no accents, lower case, only letters and digits separated by single spaces. */
export function normaliseName(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[øłđðßæœıþ]/g, c => LETTERS[c])
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * How well a name matches a query, or 0 for no match. Every word of the query must be a word of the name (the best match),
 * start one (so "yam" finds "Lamine Yamal") or sit inside the name (the weakest match). A name that starts with the query gets a little extra.
 */
export function matchScore(name, query) {
  const words = normaliseName(query).split(' ').filter(Boolean);
  if (words.length === 0) return 0;
  const target = normaliseName(name);
  const targetWords = target.split(' ');
  let score = 0;
  for (const word of words) {
    if (targetWords.some(w => w === word)) score += 5;
    else if (targetWords.some(w => w.startsWith(word))) score += 3;
    else if (target.includes(word)) score += 1;
    else return 0;
  }
  if (target.startsWith(normaliseName(query))) score += 1;
  return score;
}

/**
 * The entries of an index (players or clubs) that match a query, best match first; players who are ranked now come
 * before those who are not, then alphabetical order. `exclude` is a list of address names already chosen.
 */
export function searchEntries(entries, query, { exclude = [], limit = 40 } = {}) {
  const hits = [];
  for (const entry of entries) {
    if (exclude.includes(entry.addressName)) continue;
    const score = matchScore(entry.name, query);
    if (score > 0) hits.push({ entry, score });
  }
  hits.sort((a, b) =>
    b.score - a.score ||
    Number(b.entry.currentlyRanked !== false) - Number(a.entry.currentlyRanked !== false) ||
    a.entry.name.localeCompare(b.entry.name, 'en'));
  return hits.slice(0, limit).map(h => h.entry);
}

// ── Which names can be compared ─────────────────────────────────────────────

/**
 * True when a page file can be compared in a category (a tab id): a club's file in "clubs"; in a player category,
 * a player's file that has an entry for that role in any competition (a striker with a creator entry is a creator here).
 */
export function canCompare(file, category) {
  if (!file || typeof file !== 'object' || !file.views) return false;
  // A club's file has a score in its views; a player's has roles.
  if (category === 'clubs') return Object.values(file.views).some(view => view && typeof view.score === 'number');
  const role = CATEGORY_OF_TAB[category];
  return Boolean(role) && rolesOf(file).includes(role);
}

/**
 * The names of a selection that are valid, in order, at most MAX_NAMES. `known` is a set of the addresses the index
 * lists and `files` maps an address name to its page file (missing: not loaded or not found).
 */
export function validNames(names, category, known, files) {
  return names.filter(n => known.has(n) && canCompare(files[n], category)).slice(0, MAX_NAMES);
}

/**
 * True when the files do not all carry the same rulesVersion. The field's own text is compared, so a missing one
 * (an old file) differs from "3.1". Such a mix means the data is being rebuilt, and the numbers cannot be put side by side.
 */
export function mixedRules(files) {
  return new Set(files.map(f => String(f?.rulesVersion ?? ''))).size > 1;
}

// ── One page file becomes one column ────────────────────────────────────────

/**
 * What the compare page shows for one name in one competition view. `file` is the player's or club's own page file.
 * state: 'ranked' (in the list now), 'notRanked' (a player with only his last ranked numbers, from `asOf`),
 * or 'none' (the file has no entry in this view for this category).
 */
export function columnOf(file, category, view) {
  const base = {
    addressName: file.addressName, name: file.name, rulesVersion: file.rulesVersion ?? null,
    club: category === 'clubs' ? null : file.club?.name ?? '', clubAddressName: category === 'clubs' ? null : file.club?.addressName ?? null,
    competition: category === 'clubs' ? file.competition ?? null : null,
    state: 'none', rank: null, score: null, asOf: null, stats: {}, ingredients: [], ingredientMax: undefined, history: [], fewMatches: false,
  };
  if (category === 'clubs') {
    const entry = file.views?.[view];
    if (!entry) return base;
    return { ...base, state: 'ranked', rank: entry.rank, score: entry.score, stats: entry.stats ?? {}, ingredients: entry.ingredients ?? [], ingredientMax: entry.ingredientMax, history: entry.history ?? [], fewMatches: entry.fewMatches === true };
  }
  const entry = file.views?.[view]?.[CATEGORY_OF_TAB[category]];
  if (!entry) return base;
  if (entry.ranked) {
    return { ...base, state: 'ranked', rank: entry.rank, score: entry.score, stats: entry.stats ?? {}, ingredients: entry.ingredients ?? [], ingredientMax: entry.ingredientMax, history: entry.history ?? [], fewMatches: entry.fewMatches === true };
  }
  const last = entry.lastRanked ?? {};
  return { ...base, state: 'notRanked', score: last.score ?? null, asOf: last.date ?? null, stats: last.stats ?? {}, ingredients: last.ingredients ?? [], ingredientMax: last.ingredientMax, history: entry.history ?? [] };
}

// ── The table ───────────────────────────────────────────────────────────────

/** Stats where fewer is better. The card stats' list is shared with the rest of the site; the older keys are added. */
export const FEWER_IS_BETTER = new Set([...LOWER_IS_BETTER, 'minutesPerGoal', 'goalsConcededPerMatch']);

/** Ingredients (by key) whose real value is a "fewer is better" number. Their ingredient score is still "more is better". */
export const FEWER_IS_BETTER_INGREDIENTS = new Set(['onPitchConceded90', 'keeperConceded90', 'foulsCards90']);

const OLD_CLUB_KEYS = ['points', 'wonDrawnLost', 'goalsScored', 'goalsConceded', 'cleanSheets'];

/**
 * Which values of a row are the best. `values` is one per column (a number, or text / null for "no number");
 * the result is a list of booleans. Several values that tie for best are all marked. With fewer than two numbers
 * there is nothing to compare, so nothing is marked.
 */
export function markBest(values, fewerIsBetter = false) {
  const numbers = values.filter(v => typeof v === 'number' && Number.isFinite(v));
  if (numbers.length < 2) return values.map(() => false);
  const best = fewerIsBetter ? Math.min(...numbers) : Math.max(...numbers);
  return values.map(v => typeof v === 'number' && v === best);
}

/**
 * The rows of the comparison table, one value per column, in this order: the card stats in the file's order, then
 * for each ingredient its real per-90 (per-game) value, then each ingredient's score. A row is
 * { id, section: 'card' | 'value' | 'score', key, fewerIsBetter, values, best }.
 * Under rules v3.1 the stat keys come from the files' own stats blocks (keys a card shows, in the file's order, the first column that has
 * one deciding the order); under older rules they are the category's five stats and there are no per-90 rows.
 * `display` turns a file's ingredient score into the 0 to 100 score shown (displayIngredientScore); `v31` is true under rules v3.1.
 */
export function compareRows(category, columns, { v31, display = (score) => score }) {
  const have = columns.filter(c => c.state !== 'none');
  const rows = [];
  const add = (section, key, fewer, values) => rows.push({ id: `${section}:${key}`, section, key, fewerIsBetter: fewer, values, best: markBest(values, fewer) });
  const number = value => (typeof value === 'number' ? value : null);

  const fileCategory = category === 'clubs' ? 'club' : CATEGORY_OF_TAB[category];
  const statKeys = [];
  if (v31) {
    for (const c of have) for (const key of cardStatKeys(fileCategory, c.stats)) if (!statKeys.includes(key)) statKeys.push(key);
  } else {
    statKeys.push(...(category === 'clubs' ? OLD_CLUB_KEYS : STAT_KEYS[CATEGORY_OF_TAB[category]]));
  }
  for (const key of statKeys) add('card', key, FEWER_IS_BETTER.has(key), columns.map(c => (c.state === 'none' ? null : c.stats?.[key] ?? null)));

  const ingredientKeys = [];
  for (const c of have) for (const item of c.ingredients) if (!ingredientKeys.includes(item.key)) ingredientKeys.push(item.key);
  const ingredientOf = (c, key) => c.ingredients.find(i => i.key === key);
  if (v31) {
    for (const key of ingredientKeys) {
      const statKey = whyStatKey(key);
      if (!statKey) continue;
      const values = columns.map(c => (c.state === 'none' || !ingredientOf(c, key) ? null : number(c.stats?.[statKey])));
      if (values.some(v => v !== null)) add('value', key, FEWER_IS_BETTER_INGREDIENTS.has(key), values);
    }
  }
  for (const key of ingredientKeys) {
    add('score', key, false, columns.map(c => {
      const item = c.state === 'none' ? null : ingredientOf(c, key);
      return item ? display(item.score, c.ingredientMax) : null;
    }));
  }
  return rows;
}

/** The ingredients every column that has data shares, in the first one's order: the axes of the spider graph. */
export function sharedIngredients(columns) {
  const have = columns.filter(c => c.state !== 'none' && c.ingredients.length > 0);
  if (have.length === 0) return [];
  return have[0].ingredients.filter(item => have.every(c => c.ingredients.some(i => i.key === item.key)));
}

// ── How each name is drawn ──────────────────────────────────────────────────
// Colour, line style and marker shape together, so the graph and the chart read without colour.
// All four colours reach at least 7:1 against the cards (#16181d) and the page (#0d0d0d), and none is the gold
// or the crimson the site keeps for other things.

export const SERIES_STYLES = [
  { colour: '#56b4e9', dash: '', marker: 'circle' },
  { colour: '#fb923c', dash: '7 4', marker: 'square' },
  { colour: '#34d399', dash: '2 3', marker: 'triangle' },
  { colour: '#c4a1ff', dash: '10 3 2 3', marker: 'diamond' },
];
