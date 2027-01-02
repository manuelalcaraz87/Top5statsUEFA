import type { ScoreCategory, ScoreList } from '../services/scoresService';

export const MOVERS_FILE: string;
export const MOVERS_PER_SIDE: number;
/** `before` is null for an entry that is new to the ranking. */
export interface Mover { name: string; addressName: string; club: string | null; rank: number; before: number | null }
export interface MoversBlock { from: string; to: string; rises: Mover[]; falls: Mover[]; added: Mover[] }
export interface MoversFile {
  generatedAt: string;
  views: Partial<Record<ScoreList, {
    from: string | null;
    to: string | null;
    lists: Partial<Record<ScoreCategory, { rank: number; id: number | null; rankBefore: number | null }[]>>;
  }>>;
}
export function moversBlock(
  file: MoversFile | null | undefined,
  generatedAt: string | undefined,
  view: ScoreList,
  category: ScoreCategory,
  index: Map<number, { name: string; addressName: string; club?: string }>,
): MoversBlock | null;
export function moversNote(language: string, window: { from: string; to: string }, textOf: (key: string, values: Record<string, string>) => string): string;
