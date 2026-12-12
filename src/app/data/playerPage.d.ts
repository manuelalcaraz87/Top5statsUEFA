export type Category = 'striker' | 'creator' | 'defender' | 'goalkeeper';
export interface MatchRow {
  kickoff: string;
  competition: string;
  views: string[];
  opponent: { name: string; addressName: string };
  home: boolean;
  goalsFor: number;
  goalsAgainst: number;
  minutes: number;
  stats: Record<string, number | boolean | null>;
}
/** What the season chart needs of a match: a player's or a club's. */
export type ChartMatch = Pick<MatchRow, 'kickoff' | 'competition' | 'views' | 'opponent' | 'home' | 'goalsFor' | 'goalsAgainst'>;
/** One match of a club's match list (club-matches/<addressName>.json), oldest first. */
export interface ClubMatchRow extends ChartMatch { result: 'W' | 'D' | 'L'; points: number }
export interface Metric { id: string; kind: 'count' | 'percent'; read: (m: any) => any }
export interface Bar { match: ChartMatch; value: number; num?: number; den?: number; running: number }
export const VIEWS: string[];
export const STAT_KEYS: Record<Category, string[]>;
export const TAB_OF_CATEGORY: Record<Category, 'strikers' | 'creators' | 'defenders' | 'goalkeepers'>;
export const METRICS: Record<Category | 'club', Metric[]>;
export const TABLE_METRICS: Record<Category, string[]>;
export function leagueCodeOfView(view: string): string | null;
export function viewSlug(view: string): string;
export function viewFromParam(param: string | null, available: string[]): string;
export function mainCategory(position: string | null): Category;
export function metricsFor(category: Category | 'club'): Metric[];
export function matchesOfView<T extends { kickoff: string; views: string[] }>(matches: T[], view: string): T[];
export function buildSeries(matches: ChartMatch[], metric: Metric): { kind: 'count' | 'percent'; bars: Bar[]; total: number | null; skipped: number };
export function dayMs(day: string): number;
export interface StepPoint { t: number; score: number }
export function stepSeries(history: [string, number | null][], lastDay?: string): { segments: { points: StepPoint[]; until: number }[]; points: StepPoint[]; start: number; end: number };
export function sharedZeroScales(ranges: { min: number; max: number }[]): { min: number; max: number }[];
export function monthStarts(start: number, end: number): number[];
export function threeLetterCode(name: string): string;
export function darken(hex: string, factor: number): string;
