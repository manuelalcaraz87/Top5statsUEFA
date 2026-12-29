// The home page podium's fixed scale (design-reference/README.md): the ground is 50 ("typical last season") and the
// dashed line is 90 ("best last season"), the same for every list, never rescaled. A block stands on a base, so a score of
// 50 (or less) still shows a block. Plain JavaScript so the component and the test share it.

/** The order of the categories on the stage; the first one is shown when the page opens. */
export const STAGE_CATEGORIES = ['strikers', 'creators', 'defenders', 'goalkeepers', 'clubs'];

/** The order of the ranks across the podium, left to right: rank 1 in the middle. */
export const PODIUM_ORDER = [4, 2, 1, 3, 5];

export const BASE_PX = 34;
export const PX_PER_POINT = 4.6;
/** The stacked phone version draws the same scale sideways, in percent of the bar: the base up to 50, the rest for 50 to 100. */
export const BASE_PERCENT = 12;

const above50 = score => Math.min(50, Math.max(0, (typeof score === 'number' ? score : 0) - 50));

/** The height in pixels of the block of a score. */
export const blockHeight = score => BASE_PX + above50(score) * PX_PER_POINT;

/** The length in percent of the bar of a score in the stacked version. */
export const barPercent = score => BASE_PERCENT + (above50(score) / 50) * (100 - BASE_PERCENT);
