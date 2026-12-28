// The two directory pages: every currently ranked player grouped by club, and every club. Plain lists of links
// built from the site's two index files; the built pages carry the same lists as plain HTML (src/app/data/staticPages.mjs).
import { useState } from 'react';
import { Link } from 'react-router';
import { entityPath } from '../data/addresses.mjs';
import { clubsAlphabetical, playersByClub } from '../data/directory.mjs';
import { loadClubsIndex, loadPlayersIndex, useLoaded } from '../services/playerData';
import { t } from '../text/text.mjs';
import { NoCurrentData } from './NoCurrentData';
import { LoadError } from './player/PlayerPage';

const LINK = 'inline-flex min-h-[44px] min-w-[44px] items-center text-gray-100 underline-offset-2 hover:underline sm:min-h-0 sm:min-w-0';

export function DirectoryPage({ kind }: { kind: 'players' | 'allClubs' }) {
  const [attempt, setAttempt] = useState(0);
  // The clubs directory needs only the clubs index, so it does not ask for the (larger) players index.
  const players = useLoaded(kind === 'players' ? 'players-index' : 'players-index-not-needed', kind === 'players' ? loadPlayersIndex : () => new Promise<never>(() => {}), attempt);
  const clubs = useLoaded('clubs-index', loadClubsIndex, attempt);
  const wanted = kind === 'players' ? [players, clubs] : [clubs];
  if (wanted.some(w => w.state === 'error' || w.state === 'notFound')) return <LoadError onRetry={() => setAttempt(a => a + 1)} />;
  if (wanted.some(w => w.state !== 'ready') || clubs.state !== 'ready') return <main className="t5-wrap min-h-screen py-8"><NoCurrentData loading announce /></main>;

  if (kind === 'allClubs') {
    const list = clubsAlphabetical(clubs.data.clubs);
    return (
      <main className="t5-wrap py-8" data-directory="clubs">
        <h1 className="text-display t5-title text-white">{t('static.directory.clubsHeading')}</h1>
        <p className="mt-2 text-gray-300">{t('static.directory.clubsIntro', { count: list.length })}</p>
        <ul className="t5-card p-4 sm:p-5 mt-6 columns-1 gap-8 text-sm sm:columns-2 lg:columns-3">
          {list.map(c => <li key={c.addressName} className="break-inside-avoid sm:py-1"><Link to={entityPath('club', c.addressName)} className={LINK}>{c.name}</Link></li>)}
        </ul>
      </main>
    );
  }
  if (players.state !== 'ready') return null;
  const groups = playersByClub(players.data.players, clubs.data.clubs);
  const total = groups.reduce((n, g) => n + g.players.length, 0);
  return (
    <main className="t5-wrap py-8" data-directory="players">
      <h1 className="text-display t5-title text-white">{t('static.directory.playersHeading')}</h1>
      <p className="mt-2 text-gray-300">{t('static.directory.playersIntro', { count: total, clubs: groups.length })}</p>
      {groups.map(g => (
        <section key={g.club} className="t5-card mt-4 p-4 sm:p-5">
          <h2 className="text-display t5-h2 text-white">
            {g.clubAddress ? <Link to={entityPath('club', g.clubAddress)} className={LINK}>{g.club}</Link> : g.club}
          </h2>
          <ul className="mt-2 columns-1 gap-8 text-sm sm:columns-2 lg:columns-3">
            {g.players.map(p => <li key={p.addressName} className="break-inside-avoid sm:py-1"><Link to={entityPath('player', p.addressName)} className={LINK}>{p.name}</Link></li>)}
          </ul>
        </section>
      ))}
    </main>
  );
}
