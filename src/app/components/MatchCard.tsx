import { useEffect, useState } from 'react';
import { clubOnSite, useScores } from '../services/scoresService';
import type { NormalizedMatch } from '../services/footballDataService';
import { formatTime, formatWeekdayDate } from '../text/format.mjs';
import { pageLanguage, t } from '../text/text.mjs';

// One match in the match strip. Neutral colours only: every league and club
// looks the same. No predictions, win chances or "favourite" labels. A club's
// name is never cut: it wraps onto a second line inside the card's fixed height.

/** The height every match card has, and every box that stands in for cards (loading, no matches, no data). */
export const CARD_HEIGHT = 'min-h-[168px]';
/** A card is this wide; the longest club names still fit on two lines. */
export const CARD_WIDTH = 'w-[220px]';

interface MatchCardProps {
  match: NormalizedMatch;
  /** Club strength (0-100) for each side; undefined when there's no data. */
  homeStrength?: number;
  awayStrength?: number;
  /** Called when the card is pressed (click, Enter or Space) with the card's own button, so focus can return to it. */
  onOpen?: (match: NormalizedMatch) => void;
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Kick-off day and time in the visitor's own time zone, e.g. "Today 20:00" or "Sat 21 Nov 15:00". */
export function formatKickoff(utcDate: string, now = new Date()): string {
  const kickoff = new Date(utcDate);
  const language = pageLanguage();
  const time = formatTime(language, kickoff);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (sameLocalDay(kickoff, now)) return t('matchCard.today', { time });
  if (sameLocalDay(kickoff, tomorrow)) return t('matchCard.tomorrow', { time });
  return t('matchCard.dayAndTime', { day: formatWeekdayDate(language, kickoff), time });
}

/** Just the kick-off time in the visitor's time zone, e.g. "20:00". */
function formatKickoffTime(utcDate: string): string {
  return formatTime(pageLanguage(), utcDate);
}

/**
 * The provisional date of a match with no confirmed time, e.g. "Sun 3 Jan".
 * Read in UTC: the provider's midnight is only a stand-in, and converting it to
 * the visitor's time zone would show the day before west of London.
 */
function formatProvisionalDate(utcDate: string): string {
  return formatWeekdayDate(pageLanguage(), utcDate, true);
}

/**
 * The text after "Live": the provider's minute ("67'" or "45+2'"), or a
 * minute worked out from the kick-off time when the provider sends none.
 */
export function liveMinuteLabel(match: NormalizedMatch, now = new Date()): string {
  if (match.minute != null) {
    return match.injuryTime != null
      ? t('live.minuteWithAdded', { minute: match.minute, added: match.injuryTime })
      : t('live.minute', { minute: match.minute });
  }
  const elapsed = Math.floor((now.getTime() - new Date(match.utcDate).getTime()) / 60_000) + 1;
  if (elapsed < 1) return t('live.minute', { minute: 1 });
  if (elapsed <= 45) return t('live.minute', { minute: elapsed });
  if (elapsed <= 62) return t('live.firstHalfAdded');
  const secondHalf = elapsed - 17;
  return secondHalf <= 90 ? t('live.minute', { minute: secondHalf }) : t('live.secondHalfAdded');
}

function LiveStatus({ match }: { match: NormalizedMatch }) {
  const phase = match.livePhase;
  const estimated = phase === 'in_play' && match.minuteSource === 'estimate';
  const [now, setNow] = useState(() => new Date());

  // Without a provider minute, refresh the worked-out minute every 20 seconds.
  useEffect(() => {
    if (!estimated) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(timer);
  }, [estimated]);

  if (phase === 'half_time') {
    return (
      <span className="flex items-center gap-1 text-xs font-semibold text-red-300">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        {t('live.halfTime')}
      </span>
    );
  }
  const text =
    phase === 'extra_time' ? (match.minute != null ? t('live.extraTimeAt', { minute: liveMinuteLabel(match, now) }) : t('live.extraTime'))
    : phase === 'extra_time_break' ? t('live.extraTimeBreak')
    : phase === 'penalties' ? (match.penalties ? t('live.penaltiesAt', match.penalties) : t('live.penalties'))
    : t('live.liveAt', { minute: liveMinuteLabel(match, now) });
  return (
    <span
      className="flex items-center gap-1.5 text-xs font-semibold text-red-400"
      title={estimated ? t('live.estimatedMinute') : undefined}
    >
      <span className="h-2 w-2 animate-pulse rounded-full motion-reduce:animate-none bg-[#ff6b6b]" />
      {text}
    </span>
  );
}

export function StatusLine({ match }: { match: NormalizedMatch }) {
  if (match.status === 'live') return <LiveStatus match={match} />;
  if (match.status === 'finished') {
    return <span className="text-xs font-semibold text-[#a9b5c6]">{match.penalties ? t('matchCard.fullTimePenalties', match.penalties) : t('matchCard.fullTime')}</span>;
  }
  const stopped =
    match.livePhase === 'suspended' ? t('matchCard.suspended')
    : match.livePhase === 'postponed' ? t('matchCard.postponed')
    : match.livePhase === 'cancelled' ? t('matchCard.cancelled')
    : null;
  if (stopped) return <span className="text-xs font-semibold text-[#c3cedb]">{stopped}</span>;

  if (match.timeTbc) {
    return (
      <span className="block text-xs leading-4 text-[#a9b5c6]">
        <span className="block">{t('matchCard.provisionalDate', { date: formatProvisionalDate(match.utcDate) })}</span>
        <span className="block">{t('matchCard.timeToBeConfirmed')}</span>
      </span>
    );
  }

  // Kick-off was more than 2 minutes ago but no source has said anything yet.
  const kickedOff = new Date(match.utcDate).getTime() < Date.now() - 2 * 60_000;
  if (kickedOff) {
    return <span className="block text-xs text-[#a9b5c6]">{t('matchCard.awaitingScore', { time: formatKickoffTime(match.utcDate) })}</span>;
  }
  return <span className="text-xs font-semibold text-[#a9b5c6]">{formatKickoff(match.utcDate)}</span>;
}

/**
 * Both clubs' strength as one split bar, home on the left, with the numbers under it. The stronger side is the lighter one;
 * the numbers say the same without colour. A side with no data says so, at the same height.
 */
function StrengthBar({ home, away }: { home?: number; away?: number }) {
  const light = '#cbd5e1';
  const dim = '#4b5563';
  const known = home !== undefined || away !== undefined;
  const colour = (own?: number, other?: number) => (own === undefined ? '#2a2e35' : other !== undefined && own < other ? dim : light);
  return (
    <span className="mt-auto block pt-2.5">
      <span aria-hidden="true" className="flex h-[7px] gap-[3px]">
        <span className="rounded" style={{ flex: `${home ?? 50} 1 0`, background: colour(home, away) }} />
        <span className="rounded" style={{ flex: `${away ?? 50} 1 0`, background: colour(away, home) }} />
      </span>
      <span className="mt-1 flex items-baseline justify-between gap-2 text-xs leading-4 text-[#a9b5c6]">
        {known ? (
          <>
            <span className="tabular-nums" title={home === undefined ? undefined : t('matchCard.strengthTitle', { value: home })}>{home ?? '–'}</span>
            <span>{t('matchCard.strength')}</span>
            <span className="tabular-nums" title={away === undefined ? undefined : t('matchCard.strengthTitle', { value: away })}>{away ?? '–'}</span>
          </>
        ) : <span>{t('common.noCurrentData')}</span>}
      </span>
    </span>
  );
}

function TeamRow({ name, score, highlight }: { name: string; score: number | null; highlight: boolean }) {
  return (
    <span className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
      <span className="min-w-0 break-words text-sm font-medium leading-[19px] text-[#f1f5f9]">{name}</span>
      <span className={`text-display text-lg leading-[19px] ${highlight ? 'text-white' : 'text-[#c3cedb]'}`}>{score ?? '-'}</span>
    </span>
  );
}

export function MatchCard({ match, homeStrength, awayStrength, onOpen }: MatchCardProps) {
  const isLive = match.status === 'live';
  // The club's name and page address are the scores file's own; the match feed spells some clubs its own way.
  const { scores } = useScores();
  const home = clubOnSite(scores, match.homeTeam);
  const away = clubOnSite(scores, match.awayTeam);
  return (
    <button
      type="button"
      data-match-card={match.id}
      onClick={() => onOpen?.(match)}
      aria-haspopup="dialog"
      className={`t5-card flex h-full w-full cursor-pointer flex-col !rounded-2xl px-3.5 py-3 text-left hover:!border-[#4a525e] ${CARD_HEIGHT}`}
    >
      <span className="block min-h-4">
        <StatusLine match={match} />
      </span>
      <span className="mt-2 flex flex-col gap-0.5">
        <TeamRow name={home.name} score={match.homeScore} highlight={isLive} />
        <TeamRow name={away.name} score={match.awayScore} highlight={isLive} />
      </span>
      <StrengthBar home={homeStrength} away={awayStrength} />
    </button>
  );
}
