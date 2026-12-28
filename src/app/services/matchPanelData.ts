// Data for the match panel, built only from the site's scores file
// (/data/scores.json, already loaded for the strength bars). Nothing here
// makes a network request.
import { cardKeys } from './statText';
import type { NormalizedMatch } from './footballDataService';
import { t } from '../text/text.mjs';
import {
  clubOnSite, findByClubName, getLoadedScores, isV31, leagueIdForList, listForLeague, matchesThroughOf, rulesVersionOf, sameClubName, scoreList,
  type RulesVersion,
  type ClubLeader, type ScoreChange, type ScoreList, type ScoresFile,
} from './scoresService';

export type PlayerCategory = 'striker' | 'creator' | 'defender' | 'goalkeeper';

/** Category -> the matching tab id, for its colour, label and stat labels in top5Data. */
export const PLAYER_CATEGORIES: PlayerCategory[] = ['striker', 'creator', 'defender', 'goalkeeper'];

/** The first three stat keys of each category, in the same order as the category tabs' stat labels. */
export const FIRST_STAT_KEYS: Record<PlayerCategory, [string, string, string]> = {
  striker:    ['goals', 'minutesPerGoal', 'shotsOnTarget'],
  creator:    ['assists', 'keyPasses', 'passAccuracyPct'],
  defender:   ['tackles', 'interceptions', 'duelsWonPct'],
  goalkeeper: ['saves', 'savePct', 'cleanSheets'],
};

/** All five stat keys of each category, in the order of the category tabs' stat labels. */
export const ALL_STAT_KEYS: Record<PlayerCategory, string[]> = {
  striker:    ['goals', 'minutesPerGoal', 'shotsOnTarget', 'assists', 'minutesPlayed'],
  creator:    ['assists', 'keyPasses', 'passAccuracyPct', 'successfulDribbles', 'minutesPlayed'],
  defender:   ['tackles', 'interceptions', 'duelsWonPct', 'blocks', 'teamCleanSheets'],
  goalkeeper: ['saves', 'savePct', 'cleanSheets', 'goalsConcededPerMatch', 'matchesPlayed'],
};

export interface PanelPlayer {
  category: PlayerCategory;
  name: string;
  /** The address of the player's page; null when the file gives none. */
  addressName: string | null;
  /** The card's club name (as shown on the card). */
  club: string;
  /** The address of the club's page; null when the file has none. */
  clubAddressName: string | null;
  score: number;
  rank: number;
  /** True for a Champions League leader the file marks "few matches". */
  fewMatches: boolean;
  /** The first three stats, raw from the file (null when missing). Under rules v3.1: every card stat the file gives, one per key of statKeys. */
  stats: (string | number | null)[];
  /** Rules v3.1 only: the stat keys the card shows, in the file's order. Missing under older rules: the first three of FIRST_STAT_KEYS. */
  statKeys?: string[];
  /**
   * What the panel's own match changed for him: only set when the match is
   * finished, the scores include it and his change belongs to it. Otherwise null.
   */
  change: PanelChange | null;
}

export interface PanelChange {
  played: boolean | undefined;
  matchStats: Record<string, number | null> | null | undefined;
  /** undefined: the file doesn't say; null: not ranked before. */
  rankBefore: number | null | undefined;
  scoreBefore: number | null | undefined;
  previousLeader: string | null;
}

export type ClubLeadersOnCard = Record<PlayerCategory, PanelPlayer | null>;

export interface RankedPlayer {
  category: PlayerCategory;
  name: string;
  addressName: string | null;
  rank: number;
  score: number;
}

export interface MatchPanelData {
  /** League code of this view (la-liga, epl, ...); null when the view is unknown. */
  viewLeague: string | null;
  home: ClubLeadersOnCard;
  away: ClubLeadersOnCard;
  /** Ranked players of each club, in category order then rank order. */
  homeRanked: RankedPlayer[];
  awayRanked: RankedPlayer[];
}

/** A Champions League match uses the champions-league lists; a league match uses its own league's. */
export function viewForMatch(match: Pick<NormalizedMatch, 'leagueId'>): ScoreList {
  return listForLeague(match.leagueId);
}

/** A change counts as this match's when the kick-offs are within 10 minutes of each other. */
const SAME_MATCH_MS = 10 * 60_000;

type PanelMatch = Pick<NormalizedMatch, 'leagueId' | 'homeTeam' | 'awayTeam' | 'status' | 'utcDate'>;

function changeForMatch(
  leader: ClubLeader, change: ScoreChange | null | undefined, match: PanelMatch, club: string, through: Date | null,
): PanelChange | null {
  if (!change?.matchKickoff || match.status !== 'finished' || !through) return null;
  const kickoff = new Date(match.utcDate).getTime();
  const changeKickoff = new Date(change.matchKickoff).getTime();
  if (Number.isNaN(kickoff) || Number.isNaN(changeKickoff)) return null;
  if (through.getTime() < kickoff) return null; // the scores don't include this match yet
  if (Math.abs(changeKickoff - kickoff) > SAME_MATCH_MS) return null;
  // The opponent in the file must be the other club of this match (when the file names one).
  const other = sameClubName(club, match.homeTeam) ? match.awayTeam : match.homeTeam;
  if (change.opponent && !sameClubName(change.opponent, other)) return null;
  return {
    played: change.played,
    matchStats: change.matchStats,
    rankBefore: change.rankBefore,
    scoreBefore: change.scoreBefore,
    previousLeader: leader.previousLeader ?? null,
  };
}

function toPlayer(
  category: PlayerCategory, club: string, leader: ClubLeader, match: PanelMatch, through: Date | null, clubAddress: string | null, rules: RulesVersion,
): PanelPlayer {
  const keys = isV31(rules) ? cardKeys(category, leader.stats) : null;
  return {
    category,
    name: leader.name,
    addressName: leader.addressName ?? null,
    club,
    clubAddressName: clubAddress,
    score: leader.score,
    rank: leader.rank,
    fewMatches: leader.fewMatches === true,
    stats: (keys ?? FIRST_STAT_KEYS[category]).map(key => leader.stats?.[key] ?? null),
    ...(keys ? { statKeys: keys } : {}),
    change: changeForMatch(leader, leader.change, match, club, through),
  };
}

/** Every entry of the view's published list for a category that belongs to the club. */
function rankedFor(scores: ScoresFile | null, view: ScoreList, category: PlayerCategory, club: string) {
  return scoreList(scores, category, view).filter(e => sameClubName(e.club, club));
}

function leadersFor(scores: ScoresFile, view: ScoreList, club: string, match: PanelMatch, through: Date | null): ClubLeadersOnCard {
  const rules = rulesVersionOf(scores);
  const fromFile = scores.clubLeaders ? findByClubName(scores.clubLeaders[view], club) : undefined;
  const result = {} as ClubLeadersOnCard;
  const { name, addressName: clubAddress } = clubOnSite(scores, club);
  for (const category of PLAYER_CATEGORIES) {
    if (fromFile) {
      // The file names this club's leader (or says it has none: null).
      const leader = fromFile[category];
      result[category] = leader ? toPlayer(category, name, leader, match, through, clubAddress, rules) : null;
    } else {
      // No clubLeaders in the file (or none for this club): the best-ranked
      // player of the club in the view's published list, if there is one.
      const best = rankedFor(scores, view, category, club).sort((a, b) => a.rank - b.rank)[0];
      result[category] = best ? toPlayer(category, name, best, match, through, clubAddress, rules) : null;
    }
  }
  return result;
}

function rankedPlayers(scores: ScoresFile, view: ScoreList, club: string): RankedPlayer[] {
  return PLAYER_CATEGORIES.flatMap(category =>
    rankedFor(scores, view, category, club)
      .sort((a, b) => a.rank - b.rank)
      .map(e => ({ category, name: e.name, addressName: e.addressName ?? null, rank: e.rank, score: e.score })),
  );
}

const NO_LEADERS: ClubLeadersOnCard = { striker: null, creator: null, defender: null, goalkeeper: null };

/** Everything the panel shows for a match, from the already-loaded scores file. */
export function buildMatchPanelData(match: PanelMatch): MatchPanelData {
  const scores = getLoadedScores();
  const through = matchesThroughOf(scores);
  const view = viewForMatch(match);
  const viewLeague = leagueIdForList(view);
  if (!scores || !viewLeague) {
    return { viewLeague, home: NO_LEADERS, away: NO_LEADERS, homeRanked: [], awayRanked: [] };
  }
  return {
    viewLeague,
    home: leadersFor(scores, view, match.homeTeam, match, through),
    away: leadersFor(scores, view, match.awayTeam, match, through),
    homeRanked: rankedPlayers(scores, view, match.homeTeam),
    awayRanked: rankedPlayers(scores, view, match.awayTeam),
  };
}

/**
 * The short note under "Key matchups" about whether the scores include this
 * match, or null for no note. `through` is the scores file's matchesThrough.
 */
export function scoresNote(match: Pick<NormalizedMatch, 'status' | 'utcDate'>, through: Date | null): string | null {
  if (match.status === 'live') return t('matchPanel.notes.live');
  if (match.status === 'finished' && through) {
    const kickoff = new Date(match.utcDate);
    if (!Number.isNaN(kickoff.getTime()) && through.getTime() < kickoff.getTime()) {
      return t('matchPanel.notes.notIncluded');
    }
  }
  return null;
}
