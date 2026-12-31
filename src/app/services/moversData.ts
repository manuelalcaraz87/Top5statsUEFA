// The movers file written at build time (data/movers.mjs). Without it there is simply no movers block.
import { useEffect, useState } from 'react';
import { MOVERS_FILE, type MoversFile } from '../data/movers.mjs';

async function read(): Promise<MoversFile | null> {
  try {
    const res = await fetch(`/${MOVERS_FILE}`, { cache: 'no-cache' });
    const json = res.ok ? await res.json() : null;
    return json?.v === 1 ? json : null;
  } catch {
    return null;
  }
}

const pending = new Map<string, Promise<MoversFile | null>>();

/** The file made from the same scores as the ones on screen, or null. Read again when newer scores arrive. */
export function useMovers(generatedAt: string | undefined): MoversFile | null {
  const [file, setFile] = useState<MoversFile | null>(null);
  useEffect(() => {
    if (!generatedAt) return;
    let live = true;
    if (!pending.has(generatedAt)) pending.set(generatedAt, read());
    pending.get(generatedAt)!.then(value => { if (live) setFile(value); });
    return () => { live = false; };
  }, [generatedAt]);
  return file && file.generatedAt === generatedAt ? file : null;
}
