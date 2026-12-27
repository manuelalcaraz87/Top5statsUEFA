export const TOP_N: number;
export const TOP_LIST: number;
export function topListView(count: number, open?: boolean): { button: boolean; shown: number; expanded: boolean; labelKey: 'topList.showMore' | 'topList.showFewer'; labelCount: number };
