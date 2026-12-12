export const SITE_URL: string;
export const HOME_TITLE: string;
export interface LeagueAddress { code: string; slug: string }
export interface TabAddress { id: 'top5' | 'clubs' | 'strikers' | 'creators' | 'defenders' | 'goalkeepers'; slug: string }
export const LEAGUE_ADDRESSES: LeagueAddress[];
export const TAB_ADDRESSES: TabAddress[];
export function addressPath(leagueSlug?: string, tabSlug?: string): string;
export function allAddresses(): string[];
export function parseAddress(pathname: string): { league: LeagueAddress | null; tab: TabAddress } | null;
export function pageInfo(league: LeagueAddress | null, tab: TabAddress): { title: string; canonical: string };
export interface EntityKind { kind: 'player' | 'club'; folder: string; index: string; list: string }
export const ENTITY_KINDS: EntityKind[];
export function entityPath(kind: 'player' | 'club', addressName: string): string;
export function parseEntityAddress(pathname: string): { kind: 'player' | 'club'; addressName: string } | null;
export function entityPageInfo(kind: 'player' | 'club', addressName: string, name: string): { title: string; canonical: string };
