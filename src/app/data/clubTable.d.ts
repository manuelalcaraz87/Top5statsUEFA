export type SortDirection = 'asc' | 'desc';
export interface SortState { key: string; direction: SortDirection }
export interface ClubRowEntry {
  top5Score: number | null;
  position?: number | null;
  played?: number | null;
  stats: Array<string | number | null>;
}
export interface ClubRow<E extends ClubRowEntry = ClubRowEntry> { entry: E; rank: number | null }

export const DEFAULT_SORT: SortState;
export const TOP_CLUBS: number;
export function top5Rows<E extends ClubRowEntry>(entries: E[]): ClubRow<E>[];
export function playedFromRecord(record: unknown): number | null;
export function sortValue(entry: ClubRowEntry, key: string): number | null;
export function firstDirection(key: string): SortDirection;
export function nextSort(current: SortState, key: string): SortState;
export function sortRows<E extends ClubRowEntry>(rows: ClubRow<E>[], sort?: SortState): ClubRow<E>[];
export function ariaSort(sort: SortState, key: string): 'ascending' | 'descending' | 'none';
export function clubsView(count: number, open: boolean): { cards: number; button: boolean; expanded: boolean; table: boolean; labelKey: 'clubsTable.showTop' | 'clubsTable.showAll' };
