// The league pages' season race: which rows it shows. Plain JavaScript, shared by the app, the plain pages
// written at build time and the tests. (The movers are in movers.mjs.)

/** The season race draws the current top five. */
export const RACE_TOP = 5;

/** The Top5 Score history of one view in a player's or club's page file: [[day, score or null], ...]; empty when there is none. */
export function raceHistory(file, category, view) {
  const entry = category === 'club' ? file?.views?.[view] : file?.views?.[view]?.[category];
  return entry?.history ?? [];
}

/** The race as a table: one row per day any of the histories has, in day order, with each one's score that day (null: none). */
export function raceRows(histories) {
  const days = [...new Set(histories.flatMap(h => h.map(([day]) => day)))].sort();
  const maps = histories.map(h => new Map(h));
  return days.map(day => ({ day, scores: maps.map(m => m.get(day) ?? null) }));
}
