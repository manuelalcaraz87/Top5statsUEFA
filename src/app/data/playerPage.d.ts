export type Category = 'striker' | 'creator' | 'defender' | 'goalkeeper';
export interface MatchRow {
  /** Only on a row made up for a match of his club that is missing from his file. */
  didNotPlay?: boolean;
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
export type ChartMatch = Pick<MatchRow, 'kickoff' | 'competition' | 'views' | 'opponent' | 'home' | 'goalsFor' | 'goalsAgainst'> & { didNotPlay?: boolean };
/** One match of a club's match list (club-matches/<addressName>.json), oldest first. */
export interface ClubMatchRow extends ChartMatch { result: 'W' | 'D' | 'L'; points: number }
export interface Metric { id: string; kind: 'count' | 'percent'; read: (m: any) => any }
export interface Bar { match: ChartMatch; value: number | null; num?: number; den?: number; running: number | null; counted: boolean }
export const VIEWS: string[];
export const STAT_KEYS: Record<Category, string[]>;
export const TAB_OF_CATEGORY: Record<Category, 'strikers' | 'creators' | 'defenders' | 'goalkeepers'>;
export const METRICS: Record<Category | 'club', Metric[]>;
export const TABLE_METRICS: Record<Category, string[]>;
export const CATEGORY_OF_TAB: Record<string, Category>;
export const ROLE_ORDER: Category[];
export function rolesOf(file: { views: Record<string, Partial<Record<Category, unknown>>> }): Category[];
export function defaultRole(position: string | null, roles: Category[]): Category;
export function roleFromParam(param: string | null, position: string | null, roles: Category[]): Category;
export function viewsOf(file: { views: Record<string, Partial<Record<Category, unknown>>> }, matches: { views: string[] }[] | null | undefined): string[];
export function noEntryReason(file: { views: Record<string, Partial<Record<Category, { ranked?: boolean }>>> }, view: string, role: Category): { type: 'otherRole'; role: Category } | { type: 'minutes' } | null;
export function pageSearch(view: string, role: Category, fallbackRole: Category): string;
export function roleLinkSearch(tabId: string): string;
export function workedOutStats(role: Category, matches: ChartMatch[], keys?: string[]): Record<string, number>;
export function withDidNotPlay<T extends ChartMatch>(all: T[], inView: T[], clubMatches: ChartMatch[] | null | undefined, view: string): T[];
export function leagueCodeOfView(view: string): string | null;
export function viewSlug(view: string): string;
export function viewFromParam(param: string | null, available: string[]): string;
export function mainCategory(position: string | null): Category;
export function metricsFor(category: Category | 'club'): Metric[];
export function matchesOfView<T extends { kickoff: string; views: string[] }>(matches: T[], view: string): T[];
export function buildSeries(matches: ChartMatch[], metric: Metric, options?: { counts?: (m: ChartMatch) => boolean }): { kind: 'count' | 'percent'; bars: Bar[]; total: number | null; skipped: number };
export function dayMs(day: string): number;
export interface StepPoint { t: number; score: number }
export interface ScoreGap { from: number; to: number; score: number }
export function stepSeries(history: [string, number | null][], lastDay?: string): { segments: { points: StepPoint[]; until: number }[]; points: StepPoint[]; gaps: ScoreGap[]; start: number; end: number };
export function sharedZeroScales(ranges: { min: number; max: number }[]): { min: number; max: number }[];
export function monthStarts(start: number, end: number): number[];
export function darken(hex: string, factor: number): string;
export function chosenView(param: string | null, views: string[]): string;
export function seasonStats(file: any, role: Category, view: string, viewMatches: ChartMatch[], v31: boolean): { entry: any; source: any; keys: string[]; stats: Record<string, any> };
export function rankViewsOf(of: (view: string) => number | undefined, league: string | undefined, view: string): { view: string; rank: number }[];
