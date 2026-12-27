// How many entries a list shows when a visitor first opens it. The app (top5Data.ts) and the plain pages written at
// build time (staticPages.mjs) both read it from here, so they cannot disagree.

/** Entries on a "Top 5" list page (players, and clubs on the home page). */
export const TOP_N = 5;

/** The most entries the "Show top 20" table holds (the scores file keeps the top 20 of each list). */
export const TOP_LIST = 20;

/**
 * What a player list shows for `count` entries in the file, with its table open or closed. The five cards are always there;
 * the button and the table (which stays in the page's HTML, closed) exist only when there is more than the cards show.
 * The button says "Show top {shown}" while closed, with the real number when the file holds fewer than 20.
 */
export function topListView(count, open = false) {
  const shown = Math.min(count, TOP_LIST);
  const button = shown > TOP_N;
  return {
    button,
    shown,
    expanded: button && open,
    labelKey: button && open ? 'topList.showFewer' : 'topList.showMore',
    labelCount: button && open ? TOP_N : shown,
  };
}
