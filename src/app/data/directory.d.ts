export interface DirectoryGroup { club: string; clubAddress: string | null; players: { addressName: string; name: string }[] }
export function clubsAlphabetical<T extends { name: string; addressName: string }>(clubs: T[]): T[];
export function playersByClub(players: { addressName: string; name: string; club: string; currentlyRanked: boolean }[], clubs: { name: string; addressName: string }[]): DirectoryGroup[];
