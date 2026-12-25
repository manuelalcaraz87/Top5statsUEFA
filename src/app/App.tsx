import { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { addressPath, infoPageInfo, infoPath, pageInfo, parseAddress, parseEntityAddress, parseInfoAddress, LEAGUE_ADDRESSES } from './data/addresses.mjs';
import { SiteLogo } from './components/SiteLogo';
import { MatchesSection } from './components/MatchesSection';
import { TopStatsSection } from './components/TopStatsSection';
import { LeagueBadge } from './components/LeagueBadge';
import { LeaguePage } from './components/LeaguePage';
import { PlayerPage } from './components/player/PlayerPage';
import { ClubPage } from './components/player/ClubPage';
import { LanguageOffer, LanguageSwitch } from './components/LanguageSwitch';
import { HowItWorksPage } from './components/HowItWorksPage';
import { DirectoryPage } from './components/DirectoryPage';
import { ComparePage } from './components/compare/ComparePage';
import { HowItWorksLink } from './components/HowItWorksLink';
import { RulesNote } from './components/RulesNote';
import { setPageHead } from './data/pageHead';
import { t } from './text/text.mjs';

// League names come from the wording file, by id.
const leagues = ['la-liga', 'epl', 'serie-a', 'bundesliga', 'ligue-1', 'ucl'].map(id => ({
  id,
  color: '#94a3b8',
  accentColor: '#94a3b8',
}));

function SiteFooter({ showLink = false }: { showLink?: boolean }) {
  return (
    <footer className="border-t border-gray-800 bg-[#0d0d0d] px-4 py-5 sm:px-6 lg:px-8">
      <p className="mx-auto max-w-[1800px] text-center text-xs leading-relaxed text-[#94a3b8]">
        {t('footer.notice')}
      </p>
      {showLink && (
        <p className="mx-auto mt-3 flex max-w-[1800px] flex-wrap items-center justify-center gap-x-6 text-center text-xs text-[#94a3b8]">
          <HowItWorksLink textKey="footer.howItWorks" />
          <Link to={infoPath('compare')} data-compare-link className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:min-h-0">
            {t('footer.compare')}
          </Link>
          <Link to={infoPath('players')} data-directory-link className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:min-h-0">
            {t('footer.players')}
          </Link>
          <Link to={infoPath('allClubs')} data-directory-link className="inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:min-h-0">
            {t('footer.allClubs')}
          </Link>
        </p>
      )}
    </footer>
  );
}

export default function App() {
  const { pathname } = useLocation();
  // The page shown comes from the address.
  const entity = parseEntityAddress(pathname);
  const info = entity ? null : parseInfoAddress(pathname);
  const address = entity || info ? null : parseAddress(pathname);
  const selectedLeague = leagues.find(l => l.id === address?.league?.code) ?? leagues[0];
  const activeView: 'home' | 'league' = address?.league ? 'league' : 'home';
  const onCompare = info?.id === 'compare';

  // Each address has its own page title, canonical link and links to the other language.
  useEffect(() => {
    if (address) setPageHead(pageInfo(address.league, address.tab));
    if (info) setPageHead(infoPageInfo(info.id));
  }, [address?.league?.slug, address?.tab.id, info?.id]);

  const shouldShowUnderConstruction =
    import.meta.env.VITE_SHOW_UNDER_CONSTRUCTION === 'true';

  if (shouldShowUnderConstruction) {
    return (
      <div className="relative min-h-screen overflow-clip bg-[#0b0f19] text-white">
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(160deg, #1a1a1a 0%, #0b0f19 55%, #070b12 100%)' }}
        />

        <div className="relative z-10 flex min-h-screen flex-col">
        <div className="flex flex-1 items-center justify-center px-6 py-12">
          <div className="max-w-2xl rounded-3xl border border-white/10 bg-black/35 p-8 text-center shadow-2xl backdrop-blur-sm sm:p-12">
            <div className="mb-6 inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold uppercase tracking-[0.2em] text-[#94a3b8]">
              <SiteLogo size={20} />
              {t('underConstruction.badge')}
            </div>

            <h1 className="text-display text-4xl text-white sm:text-6xl">
              {t('underConstruction.heading')}
            </h1>

            <p className="mt-6 text-base text-slate-200 sm:text-lg">
              {t('underConstruction.body')}
            </p>
          </div>
        </div>
        <SiteFooter />
        </div>
      </div>
    );
  }

  if (!address && !entity && !info) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-[#0d0d0d]">
      {/* Top Navigation Bar - Black Theme */}
      <nav className="bg-[#1a1a1a] shadow-lg border-b border-gray-800">
        <div className="max-w-[1800px] mx-auto">
          <div className="flex items-center">
            {/* Site name (Home) */}
            <Link
              to="/"
              className={`px-6 py-4 flex items-center gap-2 transition-colors border-r border-gray-800 ${
                activeView === 'home' && !onCompare
                  ? 'bg-[#c41e3a] hover:bg-[#a01829]'
                  : 'bg-black hover:bg-gray-900'
              }`}
            >
              <SiteLogo size={28} />
              <span className="text-display text-white">
                TOP<span style={{ color: '#f4c95d' }}>5</span>STATS
              </span>
            </Link>

            {/* League Tabs */}
            <div className="flex flex-1 overflow-x-auto scrollbar-hide">
              {leagues.map((league) => (
                <Link
                  key={league.id}
                  to={addressPath(LEAGUE_ADDRESSES.find(a => a.code === league.id)!.slug)}
                  className={`px-4 py-3 text-white whitespace-nowrap transition-colors border-r border-gray-800 flex items-center gap-2 relative ${
                    selectedLeague.id === league.id && activeView === 'league'
                      ? 'bg-[#1e1e1e]'
                      : 'hover:bg-[#252525]'
                  }`}
                  style={selectedLeague.id === league.id && activeView === 'league'
                    ? { boxShadow: `inset 0 -2px 0 ${league.color}` }
                    : undefined
                  }
                >
                  <LeagueBadge league={league.id} size={24} />
                  <span>{t(`leagues.${league.id}.name`)}</span>
                </Link>
              ))}
              <Link
                to={infoPath('compare')}
                data-nav-compare
                aria-current={onCompare ? 'page' : undefined}
                className={`px-4 py-3 text-white whitespace-nowrap transition-colors border-l border-r border-gray-800 flex items-center ${onCompare ? 'bg-[#c41e3a] hover:bg-[#a01829]' : 'hover:bg-[#252525]'}`}
              >
                {t('compare.nav')}
              </Link>
            </div>

            <LanguageSwitch />
          </div>
        </div>
      </nav>

      <LanguageOffer />

      {/* Player and club pages: no match strip and no match requests. Only the site's own data files are read. */}
      {info ? (
        info.id === 'compare' ? <ComparePage /> : info.id === 'players' || info.id === 'allClubs' ? <DirectoryPage kind={info.id} /> : <HowItWorksPage />
      ) : entity ? (
        entity.kind === 'player' ? <PlayerPage key={entity.addressName} addressName={entity.addressName} /> : <ClubPage key={entity.addressName} addressName={entity.addressName} />
      ) : (
      <>
      {/* Match strip: at the top of every page (home and every league page) */}
      <RulesNote />
      <MatchesSection onlyLeagueId={activeView === 'league' ? selectedLeague.id : undefined} />

      {activeView === 'home' ? (
        /* Main Stats (social feed hidden pending redesign) */
        <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <TopStatsSection tab={address!.tab.id} />
        </div>
      ) : (
        <LeaguePage league={selectedLeague} tab={address!.tab.id} />
      )}
      </>
      )}

      <SiteFooter showLink />
    </div>
  );
}