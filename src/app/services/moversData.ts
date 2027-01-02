// The movers of one list: /data/movers.json (data/movers.mjs), with names from the site's indexes. While anything is
// missing, fails or belongs to other scores, there is simply no movers block.
import { useEffect, useState } from 'react';
import { MOVERS_FILE, moversBlock, type MoversBlock, type MoversFile } from '../data/movers.mjs';
import { loadClubsIndex, loadPlayersIndex } from './playerData';
import type { ScoreCategory, ScoreList } from './scoresService';

// In development the data files come from the live site, as the scores file does.
const URL = `${import.meta.env.DEV ? 'https://top5stats.com' : ''}/${MOVERS_FILE}`;

let held: { generatedAt: string; file: Promise<MoversFile | null> } | null = null;

/** Read once for each scores file. A file that fails or does not match is not kept: the next visit asks again. */
function load(generatedAt: string): Promise<MoversFile | null> {
  if (held?.generatedAt !== generatedAt) {
    const file = fetch(URL, { cache: 'no-cache' })
      .then(res => (res.ok ? (res.json() as Promise<MoversFile>) : null))
      .catch(() => null)
      .then(json => {
        if (json?.generatedAt === generatedAt) return json;
        if (held?.file === file) held = null;
        return null;
      });
    held = { generatedAt, file };
  }
  return held.file;
}

export function useMovers(generatedAt: string | undefined, view: ScoreList, category: ScoreCategory): MoversBlock | null {
  const [found, setFound] = useState<{ key: string; block: MoversBlock | null } | null>(null);
  const key = `${generatedAt} ${view} ${category}`;
  useEffect(() => {
    if (!generatedAt) return;
    let live = true;
    (async () => {
      const file = await load(generatedAt);
      if (!file?.views?.[view]?.lists?.[category]?.length) return;
      const entries: { id: number; name: string; addressName: string; club?: string }[] =
        category === 'club' ? (await loadClubsIndex()).clubs : (await loadPlayersIndex()).players;
      const block = moversBlock(file, generatedAt, view, category, new Map(entries.map(e => [e.id, e])));
      if (live) setFound({ key, block });
    })().catch(() => {}); // an index that cannot be read: no block
    return () => { live = false; };
  }, [generatedAt, view, category, key]);
  // Only what was worked out for what is on screen now.
  return found?.key === key ? found.block : null;
}
