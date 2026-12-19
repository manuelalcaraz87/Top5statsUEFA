// One line under the navigation bar: "Scores were recalculated with updated rules on {date}."
// Shown only when the loaded scores file is made under rules v3.0 and the owner has set the
// day in src/app/data/rulesNote.mjs, for 14 days from that day. A visitor can close it; the
// choice is remembered for that day (a new day set later shows it again).
import { useState } from 'react';
import { RULES_UPDATED_ON, noteIsDue } from '../data/rulesNote.mjs';
import { useRulesVersion, type RulesVersion } from '../services/scoresService';
import { formatDate } from '../text/format.mjs';
import { pageLanguage, t } from '../text/text.mjs';

const DISMISSED_KEY = 'top5stats.rulesNoteDismissed';

// Storage can be blocked: then the note is simply shown again next time.
function wasDismissed(): boolean {
  try { return window.localStorage.getItem(DISMISSED_KEY) === RULES_UPDATED_ON; } catch { return false; }
}

function rememberDismissal(): void {
  try { window.localStorage.setItem(DISMISSED_KEY, RULES_UPDATED_ON); } catch { /* not remembered */ }
}

/** On the pages that read scores.json anyway: the rules come from that file. */
export function RulesNote() {
  const { rules, ready } = useRulesVersion();
  return ready ? <RulesNoteView rules={rules} /> : null;
}

/** Player and club pages give the rules from their own page file, so they never load scores.json for this. */
export function RulesNoteView({ rules }: { rules: RulesVersion }) {
  const [closed, setClosed] = useState(wasDismissed);
  if (rules !== '3.0' || closed || !noteIsDue(RULES_UPDATED_ON)) return null;
  return (
    <div data-rules-note className="flex items-center justify-center gap-1 border-b border-gray-800 bg-[#1a1a1a] px-2 text-[11px] text-gray-200 sm:gap-3 sm:px-3 sm:text-xs">
      <p className="min-w-0 py-1">{t('rulesNote.message', { date: formatDate(pageLanguage(), `${RULES_UPDATED_ON}T12:00:00Z`, true) })}</p>
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={() => { rememberDismissal(); setClosed(true); }}
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded text-base text-gray-300 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  );
}
