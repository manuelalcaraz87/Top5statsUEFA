export type SquadRole = 'goalkeeper' | 'defender' | 'creator' | 'striker';
export interface SquadPlayer {
  id: number;
  addressName: string;
  name: string;
  position: string | null;
  role: SquadRole;
  ranked: boolean;
  score: number | null;
  rank: number | null;
  lastRankedDate?: string | null;
  minutes: number;
  minutesShare: number;
  creatorScore?: number | null;
  creatorRank?: number | null;
}
export interface SquadRow {
  state: 'ranked' | 'unranked' | 'never';
  score: number | null;
  rank: number | null;
  lastRankedDate: string | null;
  minutes: number;
  share: number;
  creatorScore: number | null;
  search: string;
  creatorSearch: string;
}
export const SQUAD_ROLES: SquadRole[];
export const RANKED_SHARE: number;
export function squadGroups(entry: { squad?: SquadPlayer[] } | null | undefined): { groups: { role: SquadRole; players: SquadPlayer[] }[]; count: number } | null;
export function unscoredCount(entry: { unscoredPlayers?: number } | null | undefined): number;
export function shareOf(player: Pick<SquadPlayer, 'minutesShare'>): number;
export function squadRow(player: SquadPlayer, view: string): SquadRow;
