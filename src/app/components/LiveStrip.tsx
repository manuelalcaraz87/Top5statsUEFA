// Phones only (under 700 px; under 768 px on the home page): a slim strip above the ranking with the match in play (score and minute) or, with nothing
// live, the next kick-off (or, with none to come, the latest result), and how many more there are today. Tapping it moves to the matches section below the ranking.
// Every state is the same height: a line of status, then two lines for the two clubs.
import { ChevronDown } from 'lucide-react';
import { StatusLine } from './MatchCard';
import { clubOnSite, useScores } from '../services/scoresService';
import type { NormalizedMatch } from '../services/footballDataService';
import { t } from '../text/text.mjs';

const kickoff = (m: NormalizedMatch) => new Date(m.utcDate).getTime();
/** Not suspended, postponed or cancelled. */
const stillOn = (m: NormalizedMatch) => !(m.status === 'upcoming' && m.livePhase != null);

/**
 * The match in play, else one past kick-off with no score yet, else the next one to kick off (one with a confirmed time
 * first). With none of those, the latest result, else one that is postponed, suspended or cancelled: the strip never says
 * there are no matches while there are cards further down.
 */
function featured(matches: NormalizedMatch[], now: number): NormalizedMatch | undefined {
  const byKickoff = [...matches].sort((a, b) => kickoff(a) - kickoff(b));
  const due = byKickoff.filter(m => m.status === 'upcoming' && stillOn(m));
  const upcoming = due.filter(m => kickoff(m) > now - 2 * 60_000);
  const awaiting = due.find(m => !m.timeTbc && kickoff(m) <= now - 2 * 60_000 && kickoff(m) > now - 3 * 60 * 60_000);
  return byKickoff.find(m => m.status === 'live') ?? awaiting ?? upcoming.find(m => !m.timeTbc) ?? upcoming[0]
    ?? byKickoff.filter(m => m.status === 'finished').pop() ?? byKickoff[0];
}

export function LiveStrip({ matches, emptyText, announce, onGo }: {
  matches: NormalizedMatch[];
  /** What to say when there is no match to show: loading, waking up, no data or no matches. */
  emptyText: string;
  announce: boolean;
  onGo: () => void;
}) {
  const { scores } = useScores();
  const now = new Date();
  const match = featured(matches, now.getTime());
  const today = now.toDateString();
  const more = matches.filter(m => m !== match && m.status !== 'finished' && stillOn(m) && new Date(m.utcDate).toDateString() === today).length;
  const rows = match
    ? [
        { name: clubOnSite(scores, match.homeTeam).name, score: match.homeScore },
        { name: clubOnSite(scores, match.awayTeam).name, score: match.awayScore },
      ]
    : [];

  return (
    <div className="t5-wrap pt-3">
      <button
        type="button"
        data-live-strip
        onClick={onGo}
        className="t5-card flex min-h-[96px] w-full flex-col justify-center gap-1 !rounded-2xl px-3.5 py-2 text-left"
      >
        <span className="flex w-full items-center justify-between gap-3">
          <span className="min-w-0 text-xs font-semibold text-[#a9b5c6]">
            {match
              ? <StatusLine match={match} />
              : t('matchStrip.heading')}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-[#a9b5c6]">
            {more > 0 && <span>{t('liveStrip.more', { count: more })}</span>}
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">{t('liveStrip.go')}</span>
          </span>
        </span>
        {match ? (
          rows.map((row, i) => (
            <span key={i} className="flex w-full items-baseline justify-between gap-3 text-sm font-medium leading-[19px] text-[#f1f5f9]">
              <span className="min-w-0 break-words">{row.name}</span>
              {row.score !== null && <span className="text-display shrink-0 text-lg leading-[19px]">{row.score}</span>}
            </span>
          ))
        ) : (
          <span className="flex min-h-[38px] items-center text-sm text-[#94a3b8]" role={announce ? 'status' : undefined}>{emptyText}</span>
        )}
      </button>
    </div>
  );
}
