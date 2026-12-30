// Loads the files behind the player and club pages from /data/: the two
// indexes, a player's page file and his match list. These are the site's own
// published files; nothing here asks a football data provider for anything.
import { squadTotalsFile, type SquadTotalsFile } from '../data/squad.mjs';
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
  /** Champions League view only (rules v3.0): true while his club has played fewer than 8 Champions League matches. Missing = no mark. */
  fewMatches?: boolean;
  stats: Record<string, string | number | null>;
  ingredients: Ingredient[];
  /** Rules v3.1: the top of the ingredient scale. */
  ingredientMax?: number;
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
  /** Rules v3.1: the top of the ingredient scale. */
  ingredientMax?: number;
  };
  history: [string, number | null][];
}
export type ViewEntry = RankedView | UnrankedView;

export interface PlayerFile {
  /** "3.0" or "3.1" under those rules; missing under v2.5. */
  rulesVersion?: string;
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
  /** Champions League view only (rules v3.0): see RankedView.fewMatches. */
  fewMatches?: boolean;
  stats: Record<string, string | number | null>;
  ingredients: Ingredient[];
  /** Rules v3.1: the top of the ingredient scale. */
  ingredientMax?: number;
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
  /** "3.0" or "3.1" under those rules; missing under v2.5. */
  rulesVersion?: string;
  id: number;
  addressName: string;
  name: string;
  competition: string | null;
  views: Record<string, ClubView>;
}

export interface ClubMatchesFile { id: number; addressName: string; matches: ClubMatchRow[] }

export interface PlayerMatchesFile { id: number; addressName: string; matches: MatchRow[] }

// Files already read, kept only while this page stays open and only for a while. Score histories are
// recalculated in full when the scoring rules change, so nothing is kept long, nothing is kept in
// storage, and every read asks the server whether the browser's saved copy is still current ("no-cache").
const KEEP_MS = 10 * 60_000;
const cache = new Map<string, { at: number; promise: Promise<unknown> }>();

/** Forgets every file read so far (used when the scores file turns out to be made under new rules). */
export function forgetPageFiles(): void {
  cache.clear();
}

// A file that has not answered in this long counts as failed, so the page can say so instead of loading for ever. A test page can
// shorten it with window.__top5Test = { dataTimeoutMs } (set before the page loads).
const TIMEOUT_MS = 30_000;
const timeoutMs = (): number => {
  const value = (globalThis as { __top5Test?: { dataTimeoutMs?: unknown } }).__top5Test?.dataTimeoutMs;
  return typeof value === 'number' && value > 0 ? value : TIMEOUT_MS;
};

function getJson<T>(path: string): Promise<T> {
  let hit = cache.get(path);
  if (hit && Date.now() - hit.at > KEEP_MS) hit = undefined;
  if (!hit) {
    const timer = new AbortController();
    const stop = setTimeout(() => timer.abort(), timeoutMs());
    const promise = fetch(`${BASE}/${path}`, { cache: 'no-cache', signal: timer.signal }).then(res => {
      if (!res.ok) throw Object.assign(new Error(`${path}: ${res.status}`), { status: res.status });
      return res.json();
    }).finally(() => clearTimeout(stop));
    const entry = { at: Date.now(), promise };
    promise.catch(() => { if (cache.get(path) === entry) cache.delete(path); }); // a failure is not remembered: "Try again" asks again
    cache.set(path, entry);
    hit = entry;
  }
  return hit.promise as Promise<T>;
}

export const loadPlayersIndex = () => getJson<{ players: IndexPlayer[] }>('players-index.json');
export const loadClubsIndex = () => getJson<{ clubs: IndexClub[] }>('clubs-index.json');
export const loadPlayer = (addressName: string) => getJson<PlayerFile>(`players/${encodeURIComponent(addressName)}.json`);
export const loadPlayerMatches = (addressName: string) => getJson<PlayerMatchesFile>(`player-matches/${encodeURIComponent(addressName)}.json`);

export const loadClub = (addressName: string) => getJson<ClubFile>(`clubs/${encodeURIComponent(addressName)}.json`);
export const loadClubMatches = (addressName: string) => getJson<ClubMatchesFile>(`club-matches/${encodeURIComponent(addressName)}.json`);

/** The squad list's season totals, written by the build (scripts/make-pages.mjs). */
export const loadSquadTotals = (addressName: string): Promise<SquadTotalsFile> => fetch(`/${squadTotalsFile(encodeURIComponent(addressName))}`, { cache: 'no-cache', signal: AbortSignal.timeout(timeoutMs()) })
  .then(res => {
    if (!res.ok) throw Object.assign(new Error(`squad totals: ${res.status}`), { status: res.status });
    return res.json();
  });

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
