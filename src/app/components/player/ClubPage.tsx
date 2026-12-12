import { useEffect, useState } from 'react';
import { entityPageInfo } from '../../data/addresses.mjs';
import { NoCurrentData } from '../NoCurrentData';
import { NotFound } from '../NotFound';
import { loadClubsIndex, useLoaded } from '../../services/playerData';
import { t } from '../../text/text.mjs';
import { LoadError, usePageHead } from './PlayerPage';

// The club page is the next task: for now the club's name and a "coming soon" line.
export function ClubPage({ addressName }: { addressName: string }) {
  const [attempt, setAttempt] = useState(0);
  const index = useLoaded('clubs-index', loadClubsIndex, attempt);
  const club = index.state === 'ready' ? index.data.clubs.find(c => c.addressName === addressName) : undefined;
  usePageHead(club ? entityPageInfo('club', addressName, club.name) : null);
  useEffect(() => { window.scrollTo(0, 0); }, [addressName]);

  if (index.state === 'loading') return <div className="mx-auto max-w-[1800px] p-4 sm:p-6"><NoCurrentData loading /></div>;
  if (index.state === 'error') return <LoadError onRetry={() => setAttempt(a => a + 1)} />;
  if (index.state === 'notFound' || !club) return <NotFound />;
  return (
    <main className="mx-auto max-w-[1800px] px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-display text-2xl text-white">{club.name}</h1>
      <p className="mt-3 text-gray-300">{t('clubPage.comingSoon')}</p>
    </main>
  );
}
