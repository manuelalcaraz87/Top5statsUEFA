import { useEffect, useState } from 'react';
import { ClubCrest } from './ClubCrest';
import { clubOnSite, useScores } from '../services/scoresService';
import type { NormalizedMatch } from '../services/footballDataService';
import { formatTime, formatWeekdayDate } from '../text/format.mjs';
import { pageLanguage, t } from '../text/text.mjs';

// One match in the match strip. Neutral colours only: every league and club
// looks the same. No predictions, win chances or "favourite" labels.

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
      <span className="flex items-center gap-1 text-[11px] font-semibold text-red-300">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        {t('live.halfTime')}
      </span>
    );
  }
  const text =
    phase === 'extra_time' ? (match.minute != null ? t('live.extraTimeAt', { minute: liveMinuteLabel(match, now) }) : t('live.extraTime'))
    : phase === 'extra_time_break' ? t('live.extraTimeBreak')
    : phase === 'penalties' ? t('live.penalties')
    : t('live.liveAt', { minute: liveMinuteLabel(match, now) });
  return (
    <span
      className="flex items-center gap-1 text-[11px] font-semibold text-red-400"
      title={estimated ? t('live.estimatedMinute') : undefined}
    >
      <span className="h-1.5 w-1.5 animate-pulse rounded-full motion-reduce:animate-none bg-red-500" />
      {text}
    </span>
  );
}

export function StatusLine({ match }: { match: NormalizedMatch }) {
  if (match.status === 'live') return <LiveStatus match={match} />;
  if (match.status === 'finished') {
    return <span className="text-[11px] font-semibold text-gray-300">{t('matchCard.fullTime')}</span>;
  }
  const stopped =
    match.livePhase === 'suspended' ? t('matchCard.suspended')
    : match.livePhase === 'postponed' ? t('matchCard.postponed')
    : match.livePhase === 'cancelled' ? t('matchCard.cancelled')
    : null;
  if (stopped) return <span className="text-[11px] font-semibold text-gray-300">{stopped}</span>;

  if (match.timeTbc) {
    return (
      <span className="block text-[11px] leading-4 text-gray-400">
        <span className="block">{t('matchCard.provisionalDate', { date: formatProvisionalDate(match.utcDate) })}</span>
        <span className="block">{t('matchCard.timeToBeConfirmed')}</span>
      </span>
    );
  }

  // Kick-off was more than 2 minutes ago but no source has said anything yet.
  const kickedOff = new Date(match.utcDate).getTime() < Date.now() - 2 * 60_000;
  if (kickedOff) {
    return <span className="block truncate text-[11px] text-gray-400">{t('matchCard.awaitingScore', { time: formatKickoffTime(match.utcDate) })}</span>;
  }
  return <span className="text-[11px] text-gray-400">{formatKickoff(match.utcDate)}</span>;
}

function StrengthBar({ value }: { value?: number }) {
  if (value === undefined) {
    return <span className="mt-1 block min-h-[10px] text-[9px] leading-none text-[#94a3b8]">{t('common.noCurrentData')}</span>;
  }
  return (
    <span className="mt-1 flex items-center gap-1.5" title={t('matchCard.strengthTitle', { value })}>
      <span className="block h-1 flex-1 overflow-hidden rounded-full bg-[#2a2a2a]">
        <span className="block h-full rounded-full bg-slate-400" style={{ width: `${value}%` }} />
      </span>
      <span className="w-6 text-right text-[10px] tabular-nums leading-none text-gray-400">{value}</span>
    </span>
  );
}

function TeamRow({ name, addressName, score, strength, highlight }: {
  name: string;
  addressName: string | null;
  score: number | null;
  strength?: number;
  highlight: boolean;
}) {
  return (
    <span className="block">
      <span className="flex items-center justify-between gap-1">
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <ClubCrest club={name} addressName={addressName} size={22} />
          <span className="truncate text-xs leading-tight text-gray-200">{name}</span>
        </span>
        <span className={`ml-1 flex-shrink-0 text-base font-bold tabular-nums ${highlight ? 'text-white' : 'text-gray-300'}`}>
          {score ?? '-'}
        </span>
      </span>
      <StrengthBar value={strength} />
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
      className="block h-full w-full cursor-pointer rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] px-2.5 pb-2.5 pt-2 text-left transition-colors hover:border-[#3a3a3a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-400"
    >
      <span className="mb-1.5 block min-h-4">
        <StatusLine match={match} />
      </span>
      <span className="block space-y-2">
        <TeamRow name={home.name} addressName={home.addressName} score={match.homeScore} strength={homeStrength} highlight={isLive} />
        <TeamRow name={away.name} addressName={away.addressName} score={match.awayScore} strength={awayStrength} highlight={isLive} />
      </span>
    </button>
  );
}
