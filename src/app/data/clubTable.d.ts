export type ClubOrder = 'score' | 'points';
export interface ClubRowEntry {
  /** The scores file's own rank for this club in this list; missing when the file has none. */
  fileRank?: number | null;
  top5Score: number | null;
  position?: number | null;
  played?: number | null;
  stats: Array<string | number | null>;
  table?: Array<string | number | null>;
}
export interface ClubRow<E extends ClubRowEntry = ClubRowEntry> { entry: E; rank: number | null }

export const ORDERS: ClubOrder[];
export const DEFAULT_ORDER: ClubOrder;
export const TOP_CLUBS: number;
export function top5Rows<E extends ClubRowEntry>(entries: E[]): ClubRow<E>[];
export function playedFromRecord(record: unknown): number | null;
export function withTablePositions<E extends ClubRowEntry>(entries: E[]): Array<E & { position: number }>;
export function insertIntoTable<E extends ClubRowEntry>(live: E[], extra: E[]): Array<E & { position: number }>;
export function rankColumns(row: ClubRow, order: ClubOrder): { first: number | null; other: number | null; marker: boolean; gold: boolean };
export function orderRows<E extends ClubRowEntry>(rows: ClubRow<E>[], order?: ClubOrder): ClubRow<E>[];
export function clubsView(count: number, open: boolean): { cards: number; button: boolean; expanded: boolean; table: boolean; labelKey: 'clubsTable.showTop' | 'clubsTable.showAll' };
