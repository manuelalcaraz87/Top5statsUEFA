export type Language = 'en' | 'es';
export const SITE_URL: string;
export const LANGUAGES: Language[];
export function publicPath(path: string, language?: Language): string;
export interface LeagueAddress { code: string; slug: string }
export interface TabAddress { id: 'top5' | 'clubs' | 'strikers' | 'creators' | 'defenders' | 'goalkeepers'; slugs: Record<Language, string> }
export const LEAGUE_ADDRESSES: LeagueAddress[];
export const TAB_ADDRESSES: TabAddress[];
export function tabSlug(tabId: string, language?: Language): string;
export function addressPath(leagueSlug?: string, tabWord?: string): string;
export function allAddresses(language?: Language): string[];
export function parseAddress(pathname: string, language?: Language): { league: LeagueAddress | null; tab: TabAddress } | null;
export interface PageInfo { title: string; description: string; canonical: string; alternates: { hreflang: string; href: string }[] }
export function pageInfo(league: LeagueAddress | null, tab: TabAddress, language?: Language): PageInfo;
export interface EntityKind { kind: 'player' | 'club'; folders: Record<Language, string>; index: string; list: string }
export const ENTITY_KINDS: EntityKind[];
export function entityPath(kind: 'player' | 'club', addressName: string, language?: Language): string;
export function parseEntityAddress(pathname: string, language?: Language): { kind: 'player' | 'club'; addressName: string } | null;
export function entityPageInfo(kind: 'player' | 'club', addressName: string, name: string, language?: Language, details?: { club?: string; role?: string }): PageInfo;
export interface InfoPage { id: 'howItWorks' | 'compare' | 'players' | 'allClubs'; slugs: Record<Language, string> }
export const INFO_PAGES: InfoPage[];
export function infoPath(id: InfoPage['id'], language?: Language): string;
export function infoAddresses(language?: Language): string[];
export function parseInfoAddress(pathname: string, language?: Language): { id: InfoPage['id'] } | null;
export function infoPageInfo(id: InfoPage['id'], language?: Language): PageInfo;
export function twinPath(pathname: string, from: Language, to: Language): string;
export const TITLE_LIMIT: number;
export function fitTitle(base: string, language: Language): string;
