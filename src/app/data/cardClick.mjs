// Does a click inside a ranked card choose the card? Not when it landed on a link
// (the name must only follow its link, including Ctrl-click, middle-click and
// "open in new tab") or on something marked data-keep-choice (the info button).
// Only a plain left click anywhere else chooses.
export function clickChoosesCard(target, event = {}) {
  if (event.button != null && event.button !== 0) return false;
  return !(target && target.closest && target.closest('a, [data-keep-choice]'));
}
