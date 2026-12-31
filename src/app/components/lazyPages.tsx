import { useEffect, useState, type ComponentType } from 'react';
import { parseEntityAddress, parseInfoAddress } from '../data/addresses.mjs';
import { LoadError, PageLoading } from './NoCurrentData';

// The player, club and compare pages' code is downloaded only on those pages, so the home and league pages do not carry it.

function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>) {
  let Loaded: ComponentType<P> | null = null;
  let loading: Promise<void> | null = null;
  const preload = () => (loading ??= load().then(
    component => { Loaded = component; },
    error => { loading = null; throw error; },
  ));
  // Once the code is here the page is drawn at once, with no waiting box in between.
  function Page(props: P) {
    const [, setArrived] = useState(false);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
      if (!Loaded) preload().then(() => setArrived(true), () => setFailed(true));
    }, []);
    if (Loaded) return <Loaded {...props} />;
    // A failed download is most often a page left open across an update of the site: loading the page again fixes it.
    if (failed) return <LoadError onRetry={() => window.location.reload()} />;
    return <PageLoading />;
  }
  return { Page, preload };
}

export const player = lazyPage(() => import('./player/PlayerPage').then(m => m.PlayerPage));
export const club = lazyPage(() => import('./player/ClubPage').then(m => m.ClubPage));
export const compare = lazyPage(() => import('./compare/ComparePage').then(m => m.ComparePage));

/** Fetches the code of the page at this address, if it has its own, before the app first draws. `path` is inside the language. */
export function preloadPage(path: string): Promise<void> {
  const entity = parseEntityAddress(path);
  if (entity) return (entity.kind === 'player' ? player : club).preload();
  return parseInfoAddress(path)?.id === 'compare' ? compare.preload() : Promise.resolve();
}
