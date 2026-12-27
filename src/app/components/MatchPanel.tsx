import { ClubCrest } from './ClubCrest';
import { EntityLink } from './EntityLink';
import { StatusLine } from './MatchCard';
import { ScoreChip } from './top5/charts';
import { CATEGORIES, type CategoryId } from './top5/top5Data';
import { formatStat } from './top5/shared';
import { statLabel, statValueText } from '../services/statText';
import { formatOneDecimal } from '../text/format.mjs';
import { XIcon } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { tRich } from '../text/rich';
import { ordinal, pageLanguage, t } from '../text/text.mjs';
import {
  ALL_STAT_KEYS, buildMatchPanelData, scoresNote,
  type ClubLeadersOnCard, type PanelPlayer, type PlayerCategory, type RankedPlayer,
} from '../services/matchPanelData';
import type { NormalizedMatch } from '../services/footballDataService';
import type { MatchEvent, MatchDetails, StatKey } from '../services/liveMatchService';
import { clubOnSite, matchesThroughOf, useFastScoresChecks, useScores } from '../services/scoresService';
import { useMatchDetails } from '../hooks/useMatches';

// The panel that opens from a match card: both clubs' strength, four key
// matchups and the ranked players of the two clubs. Everything comes from the
// scores file that is already loaded, so opening it makes no request. The
// header follows the card's live data because the panel is given the current
// match on every render. No predictions, winners, percentages or "favourite".

const TAB_ID: Record<PlayerCategory, CategoryId> = {
  striker: 'strikers',
  creator: 'creators',
  defender: 'defenders',
  goalkeeper: 'goalkeepers',
};

interface MatchPanelProps {
  /** The match as the card currently shows it (kept up to date by the caller). */
  match: NormalizedMatch;
  homeStrength?: number;
  awayStrength?: number;
  onClose: () => void;
}

function Strength({ value }: { value?: number }) {
  return value === undefined ? (
    <p className="text-[11px] text-[#94a3b8]">{t('common.noCurrentData')}</p>
  ) : (
    <p className="text-[11px] text-gray-300">
      {tRich('matchPanel.strength', { value: <span className="font-bold tabular-nums text-white">{value}</span> })}
    </p>
  );
}

function ClubHeader({ name, address, strength, align }: { name: string; address: string | null; strength?: number; align: 'left' | 'right' }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${align === 'right' ? 'items-end text-right' : 'items-start text-left'}`}>
      <ClubCrest club={name} addressName={address} size={36} />
      <p className="max-w-full break-words text-sm font-bold leading-tight text-white"><EntityLink kind="club" addressName={address}>{name}</EntityLink></p>
      <Strength value={strength} />
    </div>
  );
}

function hasScore(match: NormalizedMatch): boolean {
  return match.homeScore !== null && match.awayScore !== null;
}

/** The lines about what this match changed for a player (empty when there is nothing to say). */
export function changeLines(category: PlayerCategory, player: PanelPlayer, noun: string, statLabels: string[]): string[] {
  const change = player.change;
  if (!change) return [];
  const lines: string[] = [];

  if (change.played === false) {
    lines.push(t('matchPanel.didNotPlay'));
  } else if (change.played === true && change.matchStats) {
    // Label then number, in the category tabs' own order; zero and minutes played are left out.
    const parts = ALL_STAT_KEYS[category].flatMap((key, i) => {
      const value = change.matchStats?.[key];
      return key === 'minutesPlayed' || key === 'matchesPlayed' || typeof value !== 'number' || value === 0 ? [] : [t('matchPanel.statPart', { label: statLabels[i], value })];
    });
    if (parts.length > 0) lines.push(t('matchPanel.thisMatch', { stats: parts.join(t('matchPanel.statSeparator')) }));
  }

  if (change.rankBefore === null) lines.push(t('matchPanel.newInRanking'));
  else if (typeof change.rankBefore === 'number') {
    lines.push(change.rankBefore === player.rank
      ? t('matchPanel.rankUnchanged', { rank: ordinal(player.rank) })
      : t('matchPanel.rankMoved', { before: ordinal(change.rankBefore), rank: ordinal(player.rank) }));
  }

  if (typeof change.scoreBefore === 'number' && formatOneDecimal(pageLanguage(), change.scoreBefore) !== formatOneDecimal(pageLanguage(), player.score)) {
    lines.push(t('matchPanel.scoreMoved', { before: formatOneDecimal(pageLanguage(), change.scoreBefore), after: formatOneDecimal(pageLanguage(), player.score) }));
  }

  if (change.previousLeader) {
    lines.push(t('matchPanel.newLeader', { club: player.club, role: noun, player: change.previousLeader }));
  }
  return lines;
}

export function PlayerSide({ category, player, align, viewLeague }: { category: PlayerCategory; player: PanelPlayer | null; align: 'left' | 'right'; viewLeague: string | null }) {
  const tab = CATEGORIES[TAB_ID[category]];
  const right = align === 'right';
  const alignment = right ? 'sm:items-end sm:text-right' : '';
  return (
    <div className={`flex min-w-0 flex-col items-start gap-1 text-left ${alignment}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: tab.colour }}>{tab.leaderLabel}</p>
      {player === null ? (
        <p className="text-sm text-[#94a3b8]">{t('common.noCurrentData')}</p>
      ) : (
        <>
          <p className="break-words text-base font-bold leading-tight text-white"><EntityLink kind="player" addressName={player.addressName}>{player.name}</EntityLink></p>
          <p className="text-xs text-gray-300"><EntityLink kind="club" addressName={player.clubAddressName}>{player.club}</EntityLink></p>
          <div className={`mt-1 flex flex-col items-start gap-0.5 ${right ? 'sm:items-end' : ''}`}>
            <ScoreChip score={player.score} colour={tab.colour} gold={player.rank === 1} fewMatches={player.fewMatches ? 'player' : undefined} />
            <span className="text-[11px] leading-tight text-gray-400">{t('common.topScore')}</span>
          </div>
          <p className="text-xs text-gray-200">{viewLeague ? t('matchPanel.rankIn', { rank: ordinal(player.rank), inCompetition: t(`in.${viewLeague}`) }) : ordinal(player.rank)}</p>
          {changeLines(category, player, tab.noun, tab.statLabels).map(line => (
            <p key={line} className="text-xs text-gray-300">{line}</p>
          ))}
          <dl className="mt-1 grid w-full grid-cols-3 gap-2">
            {(player.statKeys
              ? player.statKeys.map((key, i) => ({ key, label: statLabel(tab.id, key, true), value: statValueText(tab.id, key, player.stats[i] ?? null) }))
              : tab.statLabels.slice(0, 3).map((label, i) => ({ key: label, label, value: formatStat(player.stats[i] ?? null) }))
            ).map(({ key, label, value }) => (
              <div key={key} className="min-w-0">
                <dt className="text-[10px] leading-tight text-gray-400">{label}</dt>
                <dd className="text-sm font-bold tabular-nums leading-tight text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}

function MatchupRow({ label, left, right, viewLeague }: {
  label: string;
  viewLeague: string | null;
  left: { category: PlayerCategory; player: PanelPlayer | null };
  right: { category: PlayerCategory; player: PanelPlayer | null };
}) {
  return (
    <li
      aria-label={label}
      className="grid grid-cols-1 gap-3 rounded-xl border border-[#2a2c33] bg-[#16181d] p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-start sm:gap-4 sm:p-4"
    >
      <PlayerSide category={left.category} player={left.player} align="left" viewLeague={viewLeague} />
      <span className="text-display self-center text-center text-xs text-gray-400" aria-hidden="true">{t('matchPanel.versus')}</span>
      <PlayerSide category={right.category} player={right.player} align="right" viewLeague={viewLeague} />
    </li>
  );
}

function RankedGroup({ club, address, players }: { club: string; address: string | null; players: RankedPlayer[] }) {
  if (players.length === 0) return null;
  return (
    <div className="rounded-xl border border-[#2a2c33] bg-[#16181d] p-3">
      <div className="mb-2 flex items-center gap-2">
        <ClubCrest club={club} addressName={address} size={22} />
        <h4 className="text-sm font-bold text-white"><EntityLink kind="club" addressName={address}>{club}</EntityLink></h4>
      </div>
      <ul className="divide-y divide-[#2a2c33]">
        {players.map(p => {
          const tab = CATEGORIES[TAB_ID[p.category]];
          return (
            <li key={`${p.category}-${p.name}`} className="flex items-center justify-between gap-3 py-1.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white"><EntityLink kind="player" addressName={p.addressName}>{p.name}</EntityLink></p>
                <p className="text-[11px] text-gray-400">
                  <span style={{ color: tab.colour }}>{tab.leaderLabel}</span> · {ordinal(p.rank)}
                </p>
              </div>
              <ScoreChip score={p.score} colour={tab.colour} gold={p.rank === 1} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function eventText(e: MatchEvent): string {
  const minute = e.extraMinute ? t('live.minuteWithAdded', { minute: e.minute, added: e.extraMinute }) : t('live.minute', { minute: e.minute });
  const event = t(`timeline.events.${e.kind}`);
  return e.player ? t('timeline.lineWithPlayer', { minute, event, player: e.player }) : t('timeline.line', { minute, event });
}

function Timeline({ events, live }: { events: MatchEvent[]; live: boolean }) {
  if (events.length === 0 && !live) return null;
  const sorted = [...events].sort((a, b) =>
    (a.minute ?? 0) - (b.minute ?? 0) || (a.extraMinute ?? 0) - (b.extraMinute ?? 0));
  return (
    <section aria-label={t('timeline.heading')}>
      <h3 className="text-display mb-2 text-sm text-white">{t('timeline.heading')}</h3>
      {sorted.length === 0 ? (
        <p className="text-sm text-gray-300">{t('timeline.empty')}</p>
      ) : (
        <ul className="space-y-1.5 rounded-xl border border-[#2a2c33] bg-[#16181d] p-3">
          {sorted.map((e, i) => (
            <li key={i} className="grid grid-cols-2 gap-3 text-sm text-gray-200">
              {e.side === 'home'
                ? <><span className="min-w-0 break-words text-left">{eventText(e)}</span><span /></>
                : <><span /><span className="min-w-0 break-words text-right">{eventText(e)}</span></>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const STAT_ROWS: { key: StatKey; percent?: boolean }[] = [
  { key: 'possession', percent: true },
  { key: 'shots' },
  { key: 'shotsOnTarget' },
  { key: 'corners' },
  { key: 'fouls' },
  { key: 'saves' },
];

function MatchStats({ stats }: { stats: MatchDetails['stats'] }) {
  const rows = STAT_ROWS.flatMap(r => {
    const home = stats.home[r.key];
    const away = stats.away[r.key];
    return home === null || away === null ? [] : [{ ...r, home, away }];
  });
  if (rows.length === 0) return null;
  return (
    <section aria-label={t('matchStats.heading')}>
      <h3 className="text-display mb-2 text-sm text-white">{t('matchStats.heading')}</h3>
      <ul className="space-y-3 rounded-xl border border-[#2a2c33] bg-[#16181d] p-3">
        {rows.map(r => {
          const total = r.home + r.away;
          const homeShare = r.percent ? r.home : total > 0 ? (r.home / total) * 100 : 50;
          const awayShare = r.percent ? r.away : total > 0 ? (r.away / total) * 100 : 50;
          const suffix = r.percent ? '%' : '';
          return (
            <li key={r.key}>
              <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-baseline gap-2 text-xs">
                <span className="text-sm font-bold tabular-nums text-white">{r.home}{suffix}</span>
                <span className="text-center text-gray-400">{t(`matchStats.${r.key}`)}</span>
                <span className="text-right text-sm font-bold tabular-nums text-white">{r.away}{suffix}</span>
              </div>
              <div className="flex gap-1" aria-hidden="true">
                <span className="flex h-1 flex-1 justify-end overflow-hidden rounded-full bg-[#2a2a2a]">
                  <span className="block h-full rounded-full bg-slate-400" style={{ width: `${homeShare}%` }} />
                </span>
                <span className="flex h-1 flex-1 overflow-hidden rounded-full bg-[#2a2a2a]">
                  <span className="block h-full rounded-full bg-slate-400" style={{ width: `${awayShare}%` }} />
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function pick(leaders: ClubLeadersOnCard, category: PlayerCategory) {
  return { category, player: leaders[category] };
}

export function MatchPanel({ match, homeStrength, awayStrength, onClose }: MatchPanelProps) {
  // Re-renders when a newer scores file arrives, so the note and players stay current.
  const { scores } = useScores();
  const through = matchesThroughOf(scores);
  const note = scoresNote(match, through);
  // A finished match that the scores don't include yet: look for the new file every 5 minutes.
  useFastScoresChecks(match.status === 'finished' && note !== null);
  const data = buildMatchPanelData(match);
  const { home, away } = data;
  const rankedAny = data.homeRanked.length > 0 || data.awayRanked.length > 0;
  // Names and page addresses are the scores file's own; the match feed spells some clubs its own way.
  const homeClub = clubOnSite(scores, match.homeTeam);
  const awayClub = clubOnSite(scores, match.awayTeam);
  const summary = t('matchPanel.summary', { home: homeClub.name, away: awayClub.name });
  const viewName = data.viewLeague ? t(`leagues.${data.viewLeague}.name`) : null;
  const details = useMatchDetails(match);
  const showDetails = match.status !== 'upcoming' && details !== null;

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent
        // Focus goes back to the card that opened the panel (it may have moved in the list).
        onCloseAutoFocus={e => {
          const card = document.querySelector<HTMLElement>(`[data-match-card="${match.id}"]`);
          if (card) { e.preventDefault(); card.focus(); }
        }}
        className="[&>button:not([data-own-close])]:hidden left-0 top-0 h-[100dvh] max-h-[100dvh] w-full max-w-none translate-x-0 translate-y-0 content-start gap-5 overflow-y-auto rounded-none border-0 border-[#2a2a2a] bg-[#141414] p-4 text-white sm:left-[50%] sm:top-[50%] sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-lg sm:border sm:p-6"
      >
        <div className="pr-8">
          <DialogTitle className="sr-only">{summary}</DialogTitle>
          <DialogDescription className="sr-only">
            {viewName
              ? t('matchPanel.descriptionWithView', { home: homeClub.name, away: awayClub.name, competition: viewName })
              : t('matchPanel.description', { home: homeClub.name, away: awayClub.name })}
          </DialogDescription>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-3">
            <ClubHeader name={homeClub.name} address={homeClub.addressName} strength={homeStrength} align="left" />
            <div className="flex flex-col items-center gap-1 pt-1 text-center">
              <StatusLine match={match} />
              {hasScore(match) && (
                <p className="text-display text-2xl tabular-nums text-white">
                  {match.homeScore}<span className="px-1.5 text-gray-400">–</span>{match.awayScore}
                </p>
              )}
            </div>
            <ClubHeader name={awayClub.name} address={awayClub.addressName} strength={awayStrength} align="right" />
          </div>
        </div>

        {showDetails && <Timeline events={details.events} live={match.status === 'live'} />}
        {showDetails && <MatchStats stats={details.stats} />}

        <section aria-label={t('matchPanel.keyMatchups')}>
          <h3 className="text-display mb-2 text-sm text-white">{t('matchPanel.keyMatchups')}</h3>
          {match.leagueCode === 'CL' && <p className="mb-2 text-xs text-gray-400">{t('matchPanel.championsLeagueOnly')}</p>}
          {note && <p className="mb-2 text-xs text-gray-400">{note}</p>}
          <ul className="space-y-3">
            <MatchupRow viewLeague={data.viewLeague} label={t('matchPanel.matchups.strikerVsDefender')} left={pick(home, 'striker')} right={pick(away, 'defender')} />
            {/* The home club's player is always on the left, so here the home defender comes first. */}
            <MatchupRow viewLeague={data.viewLeague} label={t('matchPanel.matchups.defenderVsStriker')} left={pick(home, 'defender')} right={pick(away, 'striker')} />
            <MatchupRow viewLeague={data.viewLeague} label={t('matchPanel.matchups.creators')} left={pick(home, 'creator')} right={pick(away, 'creator')} />
            <MatchupRow viewLeague={data.viewLeague} label={t('matchPanel.matchups.goalkeepers')} left={pick(home, 'goalkeeper')} right={pick(away, 'goalkeeper')} />
          </ul>
        </section>

        {rankedAny && (
          <section aria-label={t('matchPanel.rankedHeading', { competition: viewName })}>
            <h3 className="text-display mb-2 text-sm text-white">{t('matchPanel.rankedHeading', { competition: viewName })}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <RankedGroup club={homeClub.name} address={homeClub.addressName} players={data.homeRanked} />
              <RankedGroup club={awayClub.name} address={awayClub.addressName} players={data.awayRanked} />
            </div>
          </section>
        )}

        <p className="text-xs text-gray-400">
          {t('matchPanel.bestPlayerNote')}
        </p>

        {/* Stands in for the dialog's own close button (hidden above), whose name is fixed in English. */}
        <DialogClose
          data-own-close
          className="ring-offset-background focus:ring-ring absolute top-4 right-4 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0"
        >
          <XIcon />
          <span className="sr-only">{t('common.close')}</span>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
