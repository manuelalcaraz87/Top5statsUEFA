// Loads the compare page's two small build-time files (see scripts/make-pages.mjs): the index of what can be compared and the
// top lists for the one-tap suggestions. They are the site's own files. If either is missing or does not read, its result is null
// and the page does what it did before the files existed. Neither is scores.json.
import { useEffect, useState } from 'react';
import {
  COMPARE_INDEX_FILE, COMPARE_TOP_FILE, decodeCompareIndex, decodeCompareTop,
  type CompareTop, type DecodedClub, type DecodedPlayer,
} from '../data/compare.mjs';

export interface CompareDerived { index: { players: DecodedPlayer[]; clubs: DecodedClub[] } | null; top: CompareTop | null }

async function read<T>(file: string, decode: (json: unknown) => T | null): Promise<T | null> {
  try {
    const res = await fetch(`/${file}`, { cache: 'no-cache' });
    if (!res.ok) return null;
    return decode(await res.json());
  } catch {
    return null;
  }
}

let pending: Promise<CompareDerived> | null = null;
let at = 0;
/** Both files, read together and kept for ten minutes; a missing or unreadable one is null. */
export function loadCompareDerived(): Promise<CompareDerived> {
  if (!pending || Date.now() - at > 10 * 60_000) {
    at = Date.now();
    pending = Promise.all([read(COMPARE_INDEX_FILE, decodeCompareIndex), read(COMPARE_TOP_FILE, decodeCompareTop)]).then(([index, top]) => ({ index, top }));
  }
  return pending;
}

export function useCompareDerived(): { state: 'loading' } | ({ state: 'ready' } & CompareDerived) {
  const [value, setValue] = useState<CompareDerived | null>(null);
  useEffect(() => {
    let live = true;
    loadCompareDerived().then(v => live && setValue(v));
    return () => { live = false; };
  }, []);
  return value ? { state: 'ready', ...value } : { state: 'loading' };
}

export type CompareIndex = NonNullable<CompareDerived['index']>;

let indexPending: Promise<CompareIndex | null> | null = null;
let indexAt = 0;
/** The compare index alone, for the search box at the top of every page: read once it is first used, kept for ten minutes. */
export function loadCompareIndex(): Promise<CompareIndex | null> {
  if (!indexPending || Date.now() - indexAt > 10 * 60_000) {
    indexAt = Date.now();
    indexPending = read(COMPARE_INDEX_FILE, decodeCompareIndex).then(index => {
      if (!index) indexPending = null; // a failed read is tried again next time
      return index;
    });
  }
  return indexPending;
}
