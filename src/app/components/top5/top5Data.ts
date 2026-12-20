import { useLeagueData } from '../../hooks/useLeagueData';
import {
  FILE_CATEGORY, badgeText, clubAddressName, clubScoreIndex, findClubScore, leagueIdForCompetition, listForLeague, opponentsFacedOf, scoreList, useScores,
  type Ingredient, type OpponentsFaced, type ScoreEntry, type ScoreList, type ScoresFile,
} from '../../services/scoresService';
import { t } from '../../text/text.mjs';
import { CATEGORY_COLOURS } from './categoryColours';
import { insertIntoTable, playedFromRecord, withTablePositions } from '../../data/clubTable.mjs';

// Shared data for the Top 5 area. Rankings, Top5 Scores and player stats come
// from the site's scores file (see scoresService.ts); the full league table
// comes from football-data.org. Anything missing is null and shows as "–",
// and an empty list shows "No current data".

export type StatValue = string | number | null;

export interface Top5Entry {
  key: string;
  /** Club name for Clubs; player name for the player categories. */
  name: string;
  /** The club shown with the shield (the club itself, or the player's club). */
  club: string;
  /** The address of this row's own page (the club's for Clubs, the player's otherwise); null or missing when it has none. */
  addressName?: string | null;
  /** The address of the club's page, for the club named in `club`; null or missing when it has none. */
  clubAddressName?: string | null;
  /** League code (la-liga, epl, ...); empty when the competition is not one of ours. */
  league: string;
  /** Top5 Score from the scores file; null when the club has none. */
  top5Score: number | null;
  /** Opponents faced (the word shown and its three-step level); null when there is no score. */
  opponentsFaced: OpponentsFaced | null;
  /** Exactly five values, in the order of the category's statLabels. */
  stats: StatValue[];
  /** True when the scores file marks this entry "few matches" (Champions League lists, rules v3.0); false or missing: no mark. */
  fewMatches?: boolean;
  /** Clubs on a competition page: the scores file's own rank for the club in this competition's list (the Top5 rank); null or missing when the file has none. */
  fileRank?: number | null;
  /** Clubs on a competition page: the club's place in that competition's table (1 = top); null or missing when unknown. */
  position?: number | null;
  /** Clubs on a competition page: matches played in that competition; null or missing when unknown. */
  played?: number | null;
  /** What the score is made of (from the scores file); absent when unknown. */
  ingredients?: Ingredient[] | null;
  /** Champions League adjustment in points; set only for clubs in the overall list. */
  clAdjustment?: number | null;
  /** The first streak badge from the scores file, worded by the site; null when there is none. */
  badge: { label: string; detail: string } | null;
  /** Clubs only: last results, oldest first (W, D or L); null when unknown. */
  form: string[] | null;
  /** Home page clubs only: Champions League record and points; null otherwise. */
  championsLeague: { record: string; points: number } | null;
}

export interface CategoryData {
  entries: Top5Entry[];
  loading: boolean;
  lastUpdated: Date | null;
  /** Set on a league or Champions League page; undefined on the home page. */
  league?: Top5League;
  /**
   * Set only when a Clubs table is built from the scores file because the live
   * table has not arrived: the time the file was generated. Null otherwise.
   */
  tableAsOf?: Date | null;
  /** True while a live table is still being waited for (only with tableAsOf). */
  checkingLive?: boolean;
}

export type CategoryId = 'clubs' | 'strikers' | 'creators' | 'defenders' | 'goalkeepers';

export interface Category {
  id: CategoryId;
  label: string;
  /** Singular label for the leader card, e.g. "Club". */
  leaderLabel: string;
  /** Lower-case singular noun, e.g. "striker", used in sentences. */
  noun: string;
  /** The site's own colour for this category (see categoryColours.ts). */
  colour: string;
  statLabels: [string, string, string, string, string];
  /**
   * Per stat: true when a lower value is better, so its bar shows the lowest
   * value as the full bar (minutes per goal, goals conceded).
   */
  lowerIsBetter: [boolean, boolean, boolean, boolean, boolean];
}

/** A category whose words are read from the wording file each time they are used. */
function makeCategory(id: CategoryId, colour: string, lowerIsBetter: Category['lowerIsBetter']): Category {
  return {
    id, colour, lowerIsBetter,
    get label() { return t(`categories.${id}.label`); },
    get leaderLabel() { return t(`categories.${id}.leaderLabel`); },
    get noun() { return t(`categories.${id}.noun`); },
    get statLabels() { return statLabels(id, id); },
  };
}

/** The five stat labels of a category, in the order of its stat keys. `group` picks the wording ("clubsHome" for the home page). */
function statLabels(id: CategoryId, group: string): Category['statLabels'] {
  return STAT_KEYS[id].map(key => t(`stats.${group}.${key}`)) as Category['statLabels'];
}

export const CATEGORIES: Record<CategoryId, Category> = {
  clubs:       makeCategory('clubs', CATEGORY_COLOURS.clubs, [false, false, false, true, false]),
  strikers:    makeCategory('strikers', CATEGORY_COLOURS.strikers, [false, true, false, false, false]),
  creators:    makeCategory('creators', CATEGORY_COLOURS.creators, [false, false, false, false, false]),
  defenders:   makeCategory('defenders', CATEGORY_COLOURS.defenders, [false, false, false, false, false]),
  goalkeepers: makeCategory('goalkeepers', CATEGORY_COLOURS.goalkeepers, [false, false, false, true, false]),
};

/** The Clubs category as shown on the home page: its five stats are league numbers. */
export function homeClubsCategory(): Category {
  return {
    ...CATEGORIES.clubs,
    statLabels: statLabels('clubs', 'clubsHome'),
  };
}

export const CATEGORY_ORDER: CategoryId[] = ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'];

const TOP_N = 5;

/** The stat keys in the scores file, in the order of each category's statLabels. */
const STAT_KEYS: Record<CategoryId, [string, string, string, string, string]> = {
  clubs:       ['points', 'wonDrawnLost', 'goalsScored', 'goalsConceded', 'cleanSheets'],
  strikers:    ['goals', 'minutesPerGoal', 'shotsOnTarget', 'assists', 'minutesPlayed'],
  creators:    ['assists', 'keyPasses', 'passAccuracyPct', 'successfulDribbles', 'minutesPlayed'],
  defenders:   ['tackles', 'interceptions', 'duelsWonPct', 'blocks', 'teamCleanSheets'],
  goalkeepers: ['saves', 'savePct', 'cleanSheets', 'goalsConcededPerMatch', 'matchesPlayed'],
};

/** A single competition to show instead of the five leagues combined. Its name comes from the wording file. */
export interface Top5League {
  /** League code, e.g. "epl" or "ucl". */
  id: string;
}

/** The first streak badge of a scores-file entry from `list`, worded by the site, or null. */
function firstBadge(e: ScoreEntry | undefined, list: ScoreList): { label: string; detail: string } | null {
  const b = e?.badges?.[0];
  return b ? badgeText(b, list) : null;
}

/** A club's last results from the scores file, or null. */
function fileForm(e?: ScoreEntry): string[] | null {
  return e?.form && e.form.length > 0 ? [...e.form] : null;
}

function entryFromFile(id: CategoryId, e: ScoreEntry, listKey: ScoreList, clubAddress: string | null, championsLeague: Top5Entry['championsLeague'] = null): Top5Entry {
  return {
    key: `${listKey}-${id}-${e.rank}-${e.name}`,
    name: e.name,
    club: e.club,
    addressName: e.addressName ?? null,
    clubAddressName: id === 'clubs' ? e.addressName ?? null : clubAddress,
    league: leagueIdForCompetition(e.competition),
    top5Score: e.score,
    opponentsFaced: opponentsFacedOf(e),
    stats: STAT_KEYS[id].map(k => e.stats?.[k] ?? null),
    fewMatches: e.fewMatches === true,
    ingredients: e.ingredients ?? null,
    clAdjustment: e.championsLeagueAdjustment ?? null,
    badge: firstBadge(e, listKey),
    form: id === 'clubs' ? fileForm(e) : null,
    championsLeague: id === 'clubs' ? championsLeague : null,
  };
}

/** A number from the scores file, or null if it is missing. */
function fileNumber(value: string | number | null | undefined): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  return value === null || value === undefined || value === '' || Number.isNaN(n) ? null : n;
}

/** One club of a competition's list as a table row, from the scores file alone (no league position yet). */
function fileClub(e: ScoreEntry, league: Top5League, listKey: ScoreList): Top5Entry {
  const points = fileNumber(e.stats?.points);
  const scored = fileNumber(e.stats?.goalsScored);
  const conceded = fileNumber(e.stats?.goalsConceded);
  return {
    key: `${league.id}-file-${e.name}`,
    name: e.name,
    club: e.club,
    addressName: e.addressName ?? null,
    clubAddressName: e.addressName ?? null,
    league: league.id,
    top5Score: e.score,
    fewMatches: e.fewMatches === true,
    opponentsFaced: opponentsFacedOf(e),
    played: playedFromRecord(e.stats?.wonDrawnLost),
    fileRank: e.rank,
    ingredients: e.ingredients ?? null,
    clAdjustment: e.championsLeagueAdjustment ?? null,
    stats: [points, e.stats?.wonDrawnLost ?? null, scored, conceded, fileNumber(e.stats?.cleanSheets)],
    badge: firstBadge(e, listKey),
    form: fileForm(e),
    championsLeague: null,
  };
}

/**
 * Clubs table for a league page built from the scores file alone: every club
 * of the competition, with its league position worked out from points, then
 * goal difference, then goals scored.
 */
function clubsFromFile(scores: ScoresFile | null, league: Top5League, listKey: ScoreList): Top5Entry[] {
  return withTablePositions(scoreList(scores, 'club', listKey).map(e => fileClub(e, league, listKey)));
}

/**
 * Everything the Top 5 tabs show. Home page (no league): the file's "overall"
 * lists. League page: that competition's lists, and the Clubs tab lists the
 * full football-data.org table with each club's Top5 Score added from the file.
 */
export function useTop5Data(league?: Top5League): Record<CategoryId, CategoryData> {
  const { scores, loading: loadingScores } = useScores();
  // Only league pages need the football-data.org table. With no league the
  // hook is given an empty id and does nothing (so its loading flag is ignored).
  const table = useLeagueData(league?.id ?? '');

  const listKey = listForLeague(league?.id);
  const generatedAt = scores ? new Date(scores.generatedAt) : null;
  const lastUpdated = generatedAt && !Number.isNaN(generatedAt.getTime()) ? generatedAt : null;

  // Home page only: each club's Champions League record, from the file's Champions League club list.
  const clIndex = !league && scores ? clubScoreIndex(scores, ['champions-league']) : null;
  const clRecord = (id: CategoryId, e: ScoreEntry): Top5Entry['championsLeague'] => {
    if (id !== 'clubs' || !clIndex) return null;
    const hit = findClubScore(clIndex, e.name);
    const record = hit?.stats?.wonDrawnLost;
    const points = fileNumber(hit?.stats?.points);
    return hit && record !== null && record !== undefined && record !== '' && points !== null
      ? { record: String(record), points }
      : null;
  };

  const fromFile = (id: CategoryId): Top5Entry[] =>
    scoreList(scores, FILE_CATEGORY[id], listKey).slice(0, TOP_N).map(e => entryFromFile(id, e, listKey, id === 'clubs' ? null : clubAddressName(scores, e.club), clRecord(id, e)));

  // Clubs on a league page: the whole table, in table order.
  let clubs: Top5Entry[];
  let tableAsOf: Date | null = null;
  if (league && table.data.standings.length === 0) {
    // The live table has not arrived (the server may be waking up, or never
    // answers): show the scores file's table so the visitor is never left
    // with an empty one. It is replaced as soon as the live table arrives.
    clubs = clubsFromFile(scores, league, listKey);
    if (clubs.length > 0) tableAsOf = lastUpdated;
  } else if (league) {
    // Score and clean sheets come from this competition's own list in the file
    // (the Champions League list holds all 36 clubs), so they match the file
    // table shown before the live one arrives.
    const index = clubScoreIndex(scores, [listKey]);
    const matched = new Set<ScoreEntry>();
    clubs = table.data.standings.map(s => {
      const hit = findClubScore(index, s.team);
      if (hit) matched.add(hit);
      return {
        key: `${league.id}-${s.team}`,
        name: s.team,
        club: s.team,
        addressName: hit?.addressName ?? clubAddressName(scores, s.team),
        clubAddressName: hit?.addressName ?? clubAddressName(scores, s.team),
        league: league.id,
        top5Score: hit?.score ?? null,
        fewMatches: hit?.fewMatches === true,
        opponentsFaced: opponentsFacedOf(hit),
        position: s.position,
        fileRank: hit?.rank ?? null,
        played: s.played,
        ingredients: hit?.ingredients ?? null,
        clAdjustment: hit?.championsLeagueAdjustment ?? null,
        // Clean sheets are not in the live table, so they come from the file.
        stats: [s.points, `${s.won}–${s.drawn}–${s.lost}`, s.gf, s.ga, fileNumber(hit?.stats?.cleanSheets)],
        badge: firstBadge(hit, listKey),
        form: fileForm(hit),
        championsLeague: null,
      };
    });
    // A club of the file's list that the live table leaves out is filled in from the file, so the
    // table always has every club of the list. The live clubs keep their live order (it can
    // separate clubs level on points by a tie-break); only the filled-in club is placed, by its
    // points, goal difference and goals scored, among them. Positions are then 1, 2, 3... with no gap.
    const left = scoreList(scores, 'club', listKey).filter(e => !matched.has(e));
    if (left.length > 0) clubs = insertIntoTable(clubs, left.map(e => fileClub(e, league, listKey)));
  } else {
    clubs = fromFile('clubs');
  }

  const clubsLoading = league ? table.loadingStandings || loadingScores : loadingScores;
  const data = (entries: Top5Entry[], loading: boolean): CategoryData => ({ entries, loading, lastUpdated, league });

  return {
    clubs:       { ...data(clubs, clubsLoading), tableAsOf, checkingLive: tableAsOf !== null && table.loadingStandings },
    strikers:    data(fromFile('strikers'), loadingScores),
    creators:    data(fromFile('creators'), loadingScores),
    defenders:   data(fromFile('defenders'), loadingScores),
    goalkeepers: data(fromFile('goalkeepers'), loadingScores),
  };
}
