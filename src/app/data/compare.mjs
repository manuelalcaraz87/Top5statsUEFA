// The compare page's rules that need no screen: what the address says, how a name is searched for,
// which names can be compared in a category, how one page file becomes a column, and which value in a
// row is the best one. Plain JavaScript so Node tests can import it (tests/compare-test.mjs).

import { infoPath, publicPath } from './addresses.mjs';
import { CATEGORY_OF_TAB, STAT_KEYS, VIEWS, rolesOf, viewSlug } from './playerPage.mjs';
import { searchNamesOf } from './searchNames.mjs';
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
 * True when the query is, or starts, the part of a name fans know it by: a nickname (searchNames.mjs), a player's surname
 * (any word after the first, or the whole of a one-word name), or any part of a club's name.
 */
function startsSurname(entry, query) {
  const q = normaliseName(query);
  const words = normaliseName(entry.name).split(' ');
  const isClub = entry.kind === 'club' || entry.competitions !== undefined;
  const from = isClub || words.length === 1 ? 0 : 1;
  const parts = words.slice(from).map((_, i) => words.slice(from + i).join(' '));
  // Typing a full name ("kylian mbappe") is as sure as typing the surname.
  if (q.includes(' ')) parts.push(words.join(' '));
  return [...parts, ...searchNamesOf(entry.addressName).map(normaliseName)].some(part => part.startsWith(q));
}

/**
 * The entries of an index (players or clubs) that match a query, the most prominent first:
 *   1. the query is or starts a surname or nickname, before a first name, before the middle of a word;
 *   2. ranked now, before not ranked;
 *   3. the higher current Top5 Score;
 *   4. alphabetical order.
 * A club is also found by its other names. `exclude` is a list of address names already chosen.
 */
export function searchEntries(entries, query, { exclude = [], limit = 40 } = {}) {
  const hits = [];
  for (const entry of entries) {
    if (exclude.includes(entry.addressName)) continue;
    const names = [entry.name, ...searchNamesOf(entry.addressName)];
    if (!names.some(name => matchScore(name, query) > 0)) continue;
    const words = normaliseName(query).split(' ');
    const startsWords = names.some(name => { const own = normaliseName(name).split(' '); return words.every(w => own.some(o => o.startsWith(w))); });
    hits.push({ entry, tier: startsSurname(entry, query) ? 0 : startsWords ? 1 : 2 });
  }
  hits.sort((a, b) =>
    a.tier - b.tier ||
    Number(b.entry.currentlyRanked !== false) - Number(a.entry.currentlyRanked !== false) ||
    (b.entry.score ?? 0) - (a.entry.score ?? 0) ||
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

/** How much someone played is not better or worse: these rows get no better-side mark and no tie sign. */
export const UNMARKED = new Set(['minutesPlayed', 'matchesPlayed']);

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
 * Which of two names leads a row of the head-to-head view: 'a', 'b', 'tie' (the two figures read the same) or 'none'
 * (one has no number to compare). `texts` are the figures as shown.
 */
export function duelLead(values, texts, fewerIsBetter = false) {
  const [a, b] = values;
  if (typeof a !== 'number' || typeof b !== 'number') return 'none';
  if (texts[0] === texts[1]) return 'tie';
  return (fewerIsBetter ? a < b : a > b) ? 'a' : 'b';
}

/**
 * The rows of the comparison table, one value per column, in this order: the card stats in the file's order, then
 * for each ingredient its real per-90 (per-game) value, then each ingredient's score. A row is
 * { id, section: 'card' | 'value' | 'score', key, fewerIsBetter, marked, values, best }. `marked` is false for UNMARKED.
 * Under rules v3.1 the stat keys come from the files' own stats blocks (keys a card shows, in the file's order, the first column that has
 * one deciding the order); under older rules they are the category's five stats and there are no per-90 rows.
 * `display` turns a file's ingredient score into the 0 to 100 score shown (displayIngredientScore); `v31` is true under rules v3.1.
 */
export function compareRows(category, columns, { v31, display = (score) => score }) {
  const have = columns.filter(c => c.state !== 'none');
  const rows = [];
  const add = (section, key, fewer, values) => {
    const marked = !UNMARKED.has(key);
    rows.push({ id: `${section}:${key}`, section, key, fewerIsBetter: fewer, marked, values, best: marked ? markBest(values, fewer) : values.map(() => false) });
  };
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
// Compare draws up to four names; the fifth style is for a competition's season race, which draws five.
// All five colours reach at least 7:1 against the cards (#16181d) and the page (#0d0d0d), and none is the gold
// or the crimson the site keeps for other things.

export const SERIES_STYLES = [
  { colour: '#56b4e9', dash: '', marker: 'circle' },
  { colour: '#fb923c', dash: '7 4', marker: 'square' },
  { colour: '#34d399', dash: '2 3', marker: 'triangle' },
  { colour: '#c4a1ff', dash: '10 3 2 3', marker: 'diamond' },
  { colour: '#f9a8d4', dash: '14 4', marker: 'triangle-down' },
];

// ── The two small files made at build time ──────────────────────────────────
// scripts/make-pages.mjs writes both from the fetched data (never from the browser):
//   data-derived/compare-top.json    the top four of every list, for the one-tap suggestions
//   data-derived/compare-index.json  every player and club with the roles / competitions it can be compared in, for the search
// If either is missing or does not read, the page does what it did before them (see decodeCompareIndex, decodeCompareTop).

export const COMPARE_TOP_FILE = 'data-derived/compare-top.json';
export const COMPARE_INDEX_FILE = 'data-derived/compare-index.json';
export const TOP_COUNT = 4;

const FILE_CATEGORY_OF = { clubs: 'club', strikers: 'striker', creators: 'creator', defenders: 'defender', goalkeepers: 'goalkeeper' };

/** One bit per role, in the order the player page lists them: striker 1, creator 2, defender 4, goalkeeper 8. */
export const ROLE_BIT = { striker: 1, creator: 2, defender: 4, goalkeeper: 8 };

/**
 * { v: 1, rulesVersion, top: { strikers: { overall: [name x4], england: [...], ... }, ... } } from the scores file:
 * the address names of the first four entries (by rank) of every list, only entries that have a page, only lists that have any.
 */
export function deriveCompareTop(scores) {
  const top = {};
  for (const category of COMPARE_CATEGORIES) {
    for (const view of VIEWS) {
      const list = scores?.categories?.[FILE_CATEGORY_OF[category]]?.[view];
      if (!Array.isArray(list)) continue;
      const names = [...list].sort((a, b) => a.rank - b.rank).filter(e => typeof e?.addressName === 'string' && SAFE_NAME.test(e.addressName)).slice(0, TOP_COUNT).map(e => e.addressName);
      if (names.length) (top[category] ??= {})[view] = names;
    }
  }
  return { v: 1, rulesVersion: typeof scores?.rulesVersion === 'string' ? scores.rulesVersion : null, top };
}

/** The top lists of a compare-top file as { category: { view: [names] } }, or null when the file is missing or does not read. */
export function decodeCompareTop(json) {
  if (!json || json.v !== 1 || typeof json.top !== 'object' || json.top === null) return null;
  const out = {};
  for (const category of COMPARE_CATEGORIES) {
    for (const view of VIEWS) {
      const names = json.top[category]?.[view];
      if (Array.isArray(names) && names.every(n => typeof n === 'string' && SAFE_NAME.test(n)) && names.length) (out[category] ??= {})[view] = names.slice(0, TOP_COUNT);
    }
  }
  return out;
}

const hex = n => n.toString(16);

/** The highest Top5 Score a page file shows now, over every competition and role, as a whole number; 0 when it is ranked nowhere. */
function bestScore(file) {
  let best = 0;
  for (const view of Object.values(file.views)) {
    // A club's view has the score itself; a player's has one entry per role.
    for (const entry of typeof view?.score === 'number' ? [view] : Object.values(view ?? {})) {
      if (entry && entry.ranked !== false && typeof entry.score === 'number') best = Math.max(best, entry.score);
    }
  }
  return Math.round(best * 10) / 10;
}

/**
 * The compact index of everything that can be compared. `players` is a list of { currentlyRanked, file } (file: the player's page file),
 * `clubs` a list of club page files. Short keys, and a club's name is written once:
 *   { v: 1, k: [club names], p: [[addressName, name, club number in k, roles, ranked 1 or 0, score]], c: [[addressName, name, competitions, score]] }
 * "score" is the best current Top5 Score (0 when not ranked now); the search box orders by it.
 * "roles" is one hex digit per competition view, in the order of VIEWS (overall, england, spain, ...): the sum of ROLE_BIT of the roles
 * the player's file has an entry for in that view (0 = none). "competitions" of a club is one bit per view, in the same order.
 */
export function deriveCompareIndex({ players, clubs }) {
  const k = [];
  const kIndex = new Map();
  const clubNumber = name => {
    if (!kIndex.has(name)) { kIndex.set(name, k.length); k.push(name); }
    return kIndex.get(name);
  };
  const p = [];
  for (const { currentlyRanked, file } of players) {
    if (!file?.views || typeof file.addressName !== 'string') continue;
    const roles = VIEWS.map(view => hex(Object.entries(ROLE_BIT).reduce((sum, [role, bit]) => sum + (file.views[view]?.[role] ? bit : 0), 0))).join('');
    p.push([file.addressName, file.name, clubNumber(file.club?.name ?? ''), roles, currentlyRanked === false ? 0 : 1, currentlyRanked === false ? 0 : bestScore(file)]);
  }
  const c = [];
  for (const file of clubs) {
    if (!file?.views || typeof file.addressName !== 'string') continue;
    c.push([file.addressName, file.name, VIEWS.reduce((sum, view, i) => sum + (file.views[view] ? 1 << i : 0), 0), bestScore(file)]);
  }
  return { v: 1, k, p, c };
}

/**
 * The index as { players: [{ addressName, name, club, currentlyRanked, roles }], clubs: [{ addressName, name, competitions }] },
 * or null when the file is missing or does not read (the page then uses players-index.json and clubs-index.json as before).
 * A row that does not read is left out.
 */
export function decodeCompareIndex(json) {
  if (!json || json.v !== 1 || !Array.isArray(json.k) || !Array.isArray(json.p) || !Array.isArray(json.c)) return null;
  const players = [];
  for (const row of json.p) {
    if (!Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1] !== 'string' || typeof row[3] !== 'string' || row[3].length !== VIEWS.length) continue;
    players.push({ addressName: row[0], name: row[1], club: typeof json.k[row[2]] === 'string' ? json.k[row[2]] : '', roles: row[3], currentlyRanked: row[4] !== 0, score: typeof row[5] === 'number' ? row[5] : 0 });
  }
  const clubs = [];
  for (const row of json.c) {
    if (Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'string' && Number.isInteger(row[2])) clubs.push({ addressName: row[0], name: row[1], competitions: row[2], score: typeof row[3] === 'number' ? row[3] : 0 });
  }
  return { players, clubs };
}

/** True when a decoded index entry for a player has an entry for the category's role in this view. */
export function playerFits(entry, category, view) {
  const digit = entry.roles?.[VIEWS.indexOf(view)];
  return digit !== undefined && (parseInt(digit, 16) & (ROLE_BIT[CATEGORY_OF_TAB[category]] ?? 0)) !== 0;
}

/** True when a decoded index entry for a club has an entry in this view. */
export function clubFits(entry, view) {
  return (entry.competitions & (1 << VIEWS.indexOf(view))) !== 0;
}

/** The roles of a decoded player entry in one view, in the order of ROLE_BIT. */
export function rolesInView(entry, view) {
  const value = parseInt(entry.roles?.[VIEWS.indexOf(view)] ?? '0', 16);
  return Object.entries(ROLE_BIT).filter(([, bit]) => value & bit).map(([role]) => role);
}
