// The club page's Squad section rules that need no screen: which players are
// listed, in which groups, what each row says, and the line under the groups.
// Plain JavaScript so Node tests can import it (tests/squad-test.mjs).

import { STAT_KEYS, pageSearch } from './playerPage.mjs';
import { cardStatKeys } from './statsV31.mjs';

/** The four groups, in the order the page shows them. */
export const SQUAD_ROLES = ['goalkeeper', 'defender', 'creator', 'striker'];

/** A player is ranked once he has played at least this share (%) of his team's minutes. */
export const RANKED_SHARE = 50;

const isNumber = n => typeof n === 'number' && Number.isFinite(n);

/**
 * The squad of one club view as groups, in the order of the file; null when the file
 * has no squad (an old file) or nobody to list, so the section is left out.
 */
export function squadGroups(entry) {
  const squad = entry && Array.isArray(entry.squad) ? entry.squad : null;
  if (!squad) return null;
  const groups = SQUAD_ROLES
    .map(role => ({ role, players: squad.filter(p => p && p.role === role) }))
    .filter(g => g.players.length > 0);
  const count = groups.reduce((sum, g) => sum + g.players.length, 0);
  return count > 0 ? { groups, count } : null;
}

/** How many players have played but are not scored: a whole number, 0 when the file does not say. */
export function unscoredCount(entry) {
  const n = entry?.unscoredPlayers;
  return isNumber(n) && n > 0 ? Math.floor(n) : 0;
}

/** The share of the club's minutes as a bar length: a whole number from 0 to 100. */
export function shareOf(player) {
  return isNumber(player.minutesShare) ? Math.min(100, Math.max(0, Math.round(player.minutesShare))) : 0;
}

/**
 * What one row shows.
 *   state "ranked":   score and rank
 *   state "unranked": his last score (with the day he was last ranked) and "Not ranked"
 *   state "never":    no score at all (a dash) and "Not ranked"
 * creator is set only when he also has a creator score with a creator rank (ranked now) and creator is not his role.
 * The search parts are the address searches of his page (?c= for the view) and of his creator view.
 */
export function squadRow(player, view) {
  const hasScore = isNumber(player.score);
  const state = !hasScore ? 'never' : player.ranked ? 'ranked' : 'unranked';
  return {
    state,
    score: hasScore ? player.score : null,
    rank: state === 'ranked' && isNumber(player.rank) ? player.rank : null,
    lastRankedDate: state === 'unranked' && player.lastRankedDate ? player.lastRankedDate : null,
    minutes: isNumber(player.minutes) ? player.minutes : 0,
    share: shareOf(player),
    // Only a creator entry that is ranked now counts: a score with no creator rank is not current.
    creatorScore: player.role !== 'creator' && isNumber(player.creatorScore) && isNumber(player.creatorRank) ? player.creatorScore : null,
    search: pageSearch(view, null, null),
    creatorSearch: pageSearch(view, 'creator', null),
  };
}

// ── The squad as one list, with season totals ───────────────────────────────

/**
 * The squad in the order the list shows it: every player ranked in this view first (goalkeepers, defenders, creators,
 * strikers, each in the file's order), then everyone else in the same order.
 */
export function squadInOrder(entry) {
  const squad = squadGroups(entry);
  if (!squad) return [];
  const all = squad.groups.flatMap(g => g.players);
  const ranked = p => p.ranked && isNumber(p.score);
  return [...all.filter(ranked), ...all.filter(p => !ranked(p))];
}

/**
 * The key season totals of one squad player in one view, from his own page file: the scored stats a card shows, in the
 * file's order, without minutes (the row has its own). Null when he is not ranked there as that role.
 */
export function squadTotalsOf(playerFile, view, role) {
  const entry = playerFile?.views?.[view]?.[role];
  if (!entry || !entry.ranked || !entry.stats) return null;
  const v31 = /^(\d+)\.(\d+)/.exec(String(playerFile.rulesVersion ?? ''));
  const newRules = !!v31 && (Number(v31[1]) > 3 || (Number(v31[1]) === 3 && Number(v31[2]) >= 1));
  const keys = (newRules ? cardStatKeys(role, entry.stats) : (STAT_KEYS[role] ?? []).filter(k => k in entry.stats)).filter(k => k !== 'minutesPlayed');
  return keys.length ? Object.fromEntries(keys.map(k => [k, entry.stats[k]])) : null;
}

/** Where the build writes one club's squad totals (scripts/make-pages.mjs). */
export const squadTotalsFile = addressName => `data-derived/squad-totals/${addressName}.json`;

/**
 * { v: 1, rulesVersion, views: { overall: { <player address>: { <stat key>: value } }, ... } } for one club file.
 * `readPlayer(addressName)` gives a player's page file or null.
 */
export function deriveSquadTotals(clubFile, readPlayer) {
  const views = {};
  for (const [view, entry] of Object.entries(clubFile.views ?? {})) {
    for (const p of squadInOrder(entry)) {
      const totals = squadTotalsOf(readPlayer(p.addressName), view, p.role);
      if (totals) (views[view] ??= {})[p.addressName] = totals;
    }
  }
  return { v: 1, rulesVersion: clubFile.rulesVersion ?? null, views };
}
