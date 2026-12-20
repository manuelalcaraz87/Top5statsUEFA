// The one-line note "Scores were recalculated with updated rules on {date}."
//
// The owner sets the day of the switch to the new scoring rules here, as
// "YYYY-MM-DD" (for example '2027-01-05'). While it is empty nothing is shown.
// The note is shown when the scores file loaded is made under rules v3.1, from the day
// below and for 14 days; a visitor can close it for good (a new day shows it again).
//
// PLACEHOLDER, TO BE FILLED IN: the owner gives the day the data switches to rules v3.1.
// Until then it is empty, so the note stays hidden (it must never show a made-up day).
export const RULES_UPDATED_ON = '';

// The day of the earlier switch, to rules v3.0. Files still made under v3.0 keep showing their note for it.
export const RULES_V30_UPDATED_ON = '2026-12-20';

/** The day of the note for a file made under these rules: v3.0 has its own day, v3.1 and later the one above. */
export function noteDayFor(rules) {
  return rules === '3.0' ? RULES_V30_UPDATED_ON : rules === '2.5' ? '' : RULES_UPDATED_ON;
}

export const NOTE_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day as a date at 00:00 UTC, or null when it is empty or not a real "YYYY-MM-DD". */
export function noteDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const start = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== value ? null : start;
}

/** True from the start of the day until 14 days later (the day itself and the 13 after). */
export function noteIsDue(value, now = new Date()) {
  const start = noteDay(value);
  if (!start) return false;
  const age = now.getTime() - start.getTime();
  return age >= 0 && age < NOTE_DAYS * DAY_MS;
}
