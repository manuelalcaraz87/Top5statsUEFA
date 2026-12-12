export function clickChoosesCard(
  target: { closest?: (selector: string) => unknown } | null,
  event?: { button?: number; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean },
): boolean;
