export const SITE_URL: string;
export const HOME_TITLE: string;
export interface LeagueAddress { code: string; slug: string; name: string }
export interface TabAddress { id: 'top5' | 'clubs' | 'strikers' | 'creators' | 'defenders' | 'goalkeepers'; slug: string; word: string }
export const LEAGUE_ADDRESSES: LeagueAddress[];
export const TAB_ADDRESSES: TabAddress[];
export function addressPath(leagueSlug?: string, tabSlug?: string): string;
export function allAddresses(): string[];
export function parseAddress(pathname: string): { league: LeagueAddress | null; tab: TabAddress } | null;
export function pageInfo(league: LeagueAddress | null, tab: TabAddress): { title: string; canonical: string };
