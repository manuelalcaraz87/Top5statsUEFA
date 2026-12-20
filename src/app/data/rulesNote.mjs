// The one-line note "Scores were recalculated with updated rules on {date}."
//
// The owner sets the day of the switch to the new scoring rules here, as
// "YYYY-MM-DD" (for example '2027-01-05'). While it is empty nothing is shown.
// The note is shown only when the scores file loaded is made under rules v3.0,
// and for 14 days from that day; a visitor can close it for good.
export const RULES_UPDATED_ON = '2026-12-20';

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
