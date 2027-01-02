// Reads the fetched data files (dist/data/ after the "Fetch latest data" step) for scripts/make-pages.mjs and the tests.
// A player or club file that is missing comes back as null, so one gap in the data never stops the whole build.
import { existsSync, readFileSync } from 'node:fs';

/** movers.json, or null: without a readable one there is no movers block, and the build goes on. */
export function readMovers(dir) {
  try {
    return JSON.parse(readFileSync(dir + 'movers.json', 'utf8'));
  } catch {
    console.warn('movers.json is missing or does not read: no movers blocks');
    return null;
  }
}

/** `dir` is the data folder with a closing slash, e.g. "dist/data/". */
export function readSiteData(dir) {
  const json = file => JSON.parse(readFileSync(dir + file, 'utf8'));
  const cache = new Map();
  const read = (folder, addressName) => {
    const file = `${folder}/${addressName}.json`;
    if (!cache.has(file)) cache.set(file, existsSync(dir + file) ? json(file) : null);
    return cache.get(file);
  };
  return {
    movers: readMovers(dir),
    scores: json('scores.json'),
    playersIndex: json('players-index.json'),
    clubsIndex: json('clubs-index.json'),
    readPlayer: addressName => read('players', addressName),
    readClub: addressName => read('clubs', addressName),
    readPlayerMatches: addressName => read('player-matches', addressName),
    readClubMatches: addressName => read('club-matches', addressName),
  };
}
