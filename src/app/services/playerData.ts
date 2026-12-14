// Loads the files behind the player and club pages from /data/: the two
// indexes, a player's page file and his match list. These are the site's own
// published files; nothing here asks a football data provider for anything.
import { useEffect, useState } from 'react';
import type { Ingredient, ScoreBadge, ScoreChange } from './scoresService';
import type { Category, ClubMatchRow, MatchRow } from '../data/playerPage.mjs';
import type { SquadPlayer } from '../data/squad.mjs';

const BASE = import.meta.env.DEV ? 'https://top5stats.com/data' : '/data';

export interface IndexPlayer { id: number; addressName: string; name: string; club: string; currentlyRanked: boolean }
export interface IndexClub { id: number; addressName: string; name: string }

export interface RankedView {
  ranked: true;
  rank: number;
  score: number;
  club: string;
  competition: string;
  opponentsFaced: string;
  opponentsFacedCode?: string;
  stats: Record<string, string | number | null>;
  ingredients: Ingredient[];
  badges: ScoreBadge[];
  change: ScoreChange | null;
  history: [string, number | null][];
}
export interface UnrankedView {
  ranked: false;
  lastRanked: {
    date: string;
    score: number;
    opponentsFaced: string;
    opponentsFacedCode?: string;
    stats: Record<string, string | number | null>;
    ingredients: Ingredient[];
  };
  history: [string, number | null][];
}
export type ViewEntry = RankedView | UnrankedView;

export interface PlayerFile {
  id: number;
  addressName: string;
  name: string;
  position: string | null;
  club: { id: number; name: string; addressName: string };
  currentlyRanked: boolean;
  views: Record<string, Partial<Record<Category, ViewEntry>>>;
}

/** A club's best player in a role, as the club file lists them; null when no player of the club is ranked there. */
export interface ClubLeaderEntry {
  id: number;
  addressName: string;
  name: string;
  score: number;
  rank: number;
  opponentsFaced: string;
  opponentsFacedCode?: string;
  stats: Record<string, string | number | null>;
}

export interface ClubView {
  rank: number;
  score: number;
  opponentsFaced: string;
  opponentsFacedCode?: string;
  stats: Record<string, string | number | null>;
  ingredients: Ingredient[];
  badges: ScoreBadge[];
  /** Last five results, oldest first. */
  form: string[];
  /** The overall view only: Champions League points added or taken away. */
  championsLeagueAdjustment?: number | null;
  change: ScoreChange | null;
  history: [string, number | null][];
  leaders: Record<Category, ClubLeaderEntry | null>;
  /** Every player of the club in this view, goalkeepers first; absent in an old file. */
  squad?: SquadPlayer[];
  /** Players who have played this season but not enough to be scored. */
  unscoredPlayers?: number;
}

/** A club's page file. A club outside the five leagues has competition null and only the Champions League view. */
export interface ClubFile {
  id: number;
  addressName: string;
  name: string;
  competition: string | null;
  views: Record<string, ClubView>;
}

export interface ClubMatchesFile { id: number; addressName: string; matches: ClubMatchRow[] }

export interface PlayerMatchesFile { id: number; addressName: string; matches: MatchRow[] }

const cache = new Map<string, Promise<unknown>>();

function getJson<T>(path: string): Promise<T> {
  let p = cache.get(path);
  if (!p) {
    p = fetch(`${BASE}/${path}`).then(res => {
      if (!res.ok) throw Object.assign(new Error(`${path}: ${res.status}`), { status: res.status });
      return res.json();
    });
    p.catch(() => cache.delete(path)); // a failure is not remembered: "Try again" asks again
    cache.set(path, p);
  }
  return p as Promise<T>;
}

export const loadPlayersIndex = () => getJson<{ players: IndexPlayer[] }>('players-index.json');
export const loadClubsIndex = () => getJson<{ clubs: IndexClub[] }>('clubs-index.json');
export const loadPlayer = (addressName: string) => getJson<PlayerFile>(`players/${encodeURIComponent(addressName)}.json`);
export const loadPlayerMatches = (addressName: string) => getJson<PlayerMatchesFile>(`player-matches/${encodeURIComponent(addressName)}.json`);

export const loadClub = (addressName: string) => getJson<ClubFile>(`clubs/${encodeURIComponent(addressName)}.json`);
export const loadClubMatches = (addressName: string) => getJson<ClubMatchesFile>(`club-matches/${encodeURIComponent(addressName)}.json`);

export type Loaded<T> =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'notFound' }
  | { state: 'ready'; data: T };

/**
 * Loads one thing for a page. `known` is the result of looking the address up in
 * its index: false means "in no index", which is a not-found page whatever the file says.
 */
export function useLoaded<T>(key: string, load: () => Promise<T>, attempt: number): Loaded<T> {
  const [result, setResult] = useState<{ key: string; attempt: number; value: Loaded<T> } | null>(null);
  useEffect(() => {
    let live = true;
    load().then(
      data => live && setResult({ key, attempt, value: { state: 'ready', data } }),
      (err: { status?: number }) => live && setResult({ key, attempt, value: { state: err?.status === 404 ? 'notFound' : 'error' } }),
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  return result && result.key === key && result.attempt === attempt ? result.value : { state: 'loading' };
}
