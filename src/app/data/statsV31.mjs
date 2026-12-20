// What the stats block of a rules v3.1 file holds and where each number is shown.
// Plain JavaScript so the pages and the tests share it.
//
// Under v3.1 the `stats` block of every entry is the numbers behind the score, in the order the
// file gives them, followed by "extra keys" kept for old readers. A key listed in CARD_KEYS is shown
// on cards and stat lists (a season total, or a percentage / per-game figure that is published once).
// "Why this score" shows, for each ingredient, the key named in WHY_KEY (the real rate). A key in
// neither list (an extra key, or one this site does not know yet) is shown nowhere. How many keys a
// card shows is whatever the file holds of these: nothing here counts them.

/** The keys a card or stat list may show, per category (the file's own order decides the order shown). */
export const CARD_KEYS = {
  club: ['pointsPerGame', 'goalDifferencePerGame', 'xgDiffPerGame', 'sotDiffPerGame', 'lastFivePoints', 'matchesPlayed'],
  striker: ['goals', 'assists', 'shotsOnTarget', 'shots', 'keyPasses', 'minutesPlayed'],
  creator: ['assists', 'keyPasses', 'successfulDribbles', 'passAccuracyPct', 'minutesPlayed'],
  defender: ['tacklesInterceptions', 'duelsWonPct', 'goalsConcededOnPitchPer90', 'blocks', 'foulsCards', 'minutesPlayed'],
  goalkeeper: ['saves', 'savePct', 'goalsConceded', 'cleanSheets', 'matchesPlayed', 'minutesPlayed'],
};

/** Site tab id -> category of the file. */
export const CATEGORY_OF_TAB_ID = { clubs: 'club', strikers: 'striker', creators: 'creator', defenders: 'defender', goalkeepers: 'goalkeeper' };

/** Per ingredient key: the key of the stats block that holds the real value "Why this score" shows. */
export const WHY_KEY = {
  strikerGoals90: 'goalsPer90PenaltyHalf',
  assists90: 'assistsPer90',
  shotsOn90: 'shotsOnTargetPer90',
  shots90: 'shotsPer90',
  keyPasses90: 'keyPassesPer90',
  dribbles90: 'successfulDribblesPer90',
  passAccuracyPct: 'passAccuracyPct',
  tacklesInterceptions90: 'tacklesInterceptionsPer90',
  duelsWonPct: 'duelsWonPct',
  onPitchConceded90: 'goalsConcededOnPitchPer90',
  blocks90: 'blocksPer90',
  goalsAssists90: 'goalsAssistsPer90',
  foulsCards90: 'foulsCardsPer90',
  savePct: 'savePct',
  keeperConceded90: 'goalsConcededPer90',
  cleanSheetRate: 'cleanSheetRate',
  saves90: 'savesPer90',
  leaguePointsPerGame: 'pointsPerGame',
  pointsPerGame: 'pointsPerGame',
  goalDifferencePerGame: 'goalDifferencePerGame',
  xgDiffPerGame: 'xgDiffPerGame',
  sotDiffPerGame: 'sotDiffPerGame',
  lastFivePoints: 'lastFivePoints',
};

// Counts are whole numbers, percentages have one decimal, every other rate two (the handover's rounding).
const PERCENT = new Set(['passAccuracyPct', 'duelsWonPct', 'savePct', 'cleanSheetRate']);
const COUNT = new Set(['goals', 'assists', 'shotsOnTarget', 'shots', 'keyPasses', 'minutesPlayed', 'successfulDribbles', 'tacklesInterceptions',
  'blocks', 'foulsCards', 'saves', 'goalsConceded', 'cleanSheets', 'matchesPlayed', 'lastFivePoints']);

/** 'count', 'percent' or 'rate' (two decimals) for a key of the stats block. */
export function statKind(key) {
  return PERCENT.has(key) ? 'percent' : COUNT.has(key) ? 'count' : 'rate';
}

/** Stats where a lower number is the better one, so its bar shows the lowest value as the full bar. */
export const LOWER_IS_BETTER = new Set(['goalsConceded', 'goalsConcededOnPitchPer90', 'foulsCards']);

/** The keys of a stats block that a card shows, in the order of the file; with no block, the category's own list with empty values. */
export function cardStatKeys(category, stats) {
  const known = CARD_KEYS[category] ?? [];
  if (!stats || typeof stats !== 'object') return [...known];
  return Object.keys(stats).filter(key => known.includes(key));
}

/**
 * A number of the stats block as text: a count as it is, a percentage with one decimal, a rate with two;
 * a dash when it is missing. A percentage gets a "%" sign unless its label already has one.
 */
export function formatStatValue(key, value, label, fixed, grouped) {
  if (value === null || value === undefined || value === '') return '–';
  if (typeof value !== 'number') return String(value);
  const kind = statKind(key);
  if (kind === 'count') return grouped ? grouped(value) : fixed(value, 0);
  if (kind === 'percent') return `${fixed(value, 1)}${label && label.includes('%') ? '' : '%'}`;
  return fixed(value, 2);
}

/** The number "Why this score" shows beside an ingredient: its stats key, or null when the block has none for it. */
export function whyStatKey(ingredientKey) {
  return WHY_KEY[ingredientKey] ?? null;
}
