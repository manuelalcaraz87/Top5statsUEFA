// One line under the navigation bar: "Scores were recalculated with updated rules on {date}."
// Shown only when the loaded scores file is made under rules v3.0 or later and the owner has set the
// day in src/app/data/rulesNote.mjs, for 14 days from that day. A visitor can close it; the
// choice is remembered for that day (a new day set later shows it again).
import { useState } from 'react';
import { noteDayFor, noteIsDue } from '../data/rulesNote.mjs';
import { useRulesVersion, useScores, type RulesVersion } from '../services/scoresService';
import { formatDate } from '../text/format.mjs';
import { pageLanguage, t } from '../text/text.mjs';

const DISMISSED_KEY = 'top5stats.rulesNoteDismissed';

// Storage can be blocked: then the note is simply shown again next time.
function wasDismissed(day: string): boolean {
  try { return window.localStorage.getItem(DISMISSED_KEY) === day; } catch { return false; }
}

function rememberDismissal(day: string): void {
  try { window.localStorage.setItem(DISMISSED_KEY, day); } catch { /* not remembered */ }
}

/**
 * On the pages that read scores.json anyway: the rules come from that file. While the file is still on its way the strip's own
 * room is held (empty, same colours and height), when the note is due today and has not been closed, so the page below does not
 * jump down when the note arrives. If the file turns out to need no note, the room is given back; if the file cannot be
 * had at all, the room is kept, so the page does not jump up at the end of the wait.
 */
export function RulesNote() {
  const { rules, ready } = useRulesVersion();
  const { scores } = useScores();
  return ready && scores ? <RulesNoteView rules={rules} /> : <RulesNoteRoom />;
}

function RulesNoteRoom() {
  const day = noteDayFor('3.1');
  if (!noteIsDue(day) || wasDismissed(day)) return null;
  // 44 px for the close button plus the 1 px line under the strip, as in RulesNoteView.
  return <div aria-hidden="true" data-rules-note-room className="min-h-[45px] border-b border-[#2a2e35] bg-[#16181d]" />;
}

/** Player and club pages give the rules from their own page file, so they never load scores.json for this. */
// `day` and `now` default to the real date and the clock; the test gives its own.
export function RulesNoteView({ rules, day = noteDayFor(rules), now }: { rules: RulesVersion; day?: string; now?: Date }) {
  const [closed, setClosed] = useState(() => wasDismissed(day));
  if (rules === '2.5' || closed || !noteIsDue(day, now)) return null;
  return (
    <div data-rules-note className="flex items-center justify-center gap-1 border-b border-[#2a2e35] bg-[#16181d] px-2 text-[11px] text-gray-200 sm:gap-3 sm:px-3 sm:text-xs">
      <p className="min-w-0 py-1">{t('rulesNote.message', { date: formatDate(pageLanguage(), `${day}T12:00:00Z`, true) })}</p>
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={() => { rememberDismissal(day); setClosed(true); }}
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded text-base text-gray-300 hover:text-white"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
}
