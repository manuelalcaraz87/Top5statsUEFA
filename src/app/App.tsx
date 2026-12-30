import { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { NotFound } from './components/NotFound';
import { infoPageInfo, infoPath, pageInfo, parseAddress, parseEntityAddress, parseInfoAddress } from './data/addresses.mjs';
import { SiteLogo } from './components/SiteLogo';
import { SiteHeader } from './components/SiteHeader';
import { MatchesSection } from './components/MatchesSection';
import { TopStatsSection } from './components/TopStatsSection';
import { LeaguePage } from './components/LeaguePage';
import { PlayerPage } from './components/player/PlayerPage';
import { ClubPage } from './components/player/ClubPage';
import { LanguageOffer } from './components/LanguageSwitch';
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

const FOOTER_LINK = 'inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 hover:text-white sm:min-h-0';

function SiteFooter({ showLink = false }: { showLink?: boolean }) {
  return (
    <footer className="mt-6 border-t border-[#2a2e35] py-5">
      <div className="t5-wrap text-[13px] leading-relaxed text-[#a9b5c6]">
        <p>{t('footer.notice')}</p>
        {showLink && (
          <p className="mt-3 flex flex-wrap items-center gap-x-6">
            <HowItWorksLink textKey="footer.howItWorks" />
            <Link to={infoPath('compare')} data-compare-link className={FOOTER_LINK}>
              {t('footer.compare')}
            </Link>
            <Link to={infoPath('players')} data-directory-link className={FOOTER_LINK}>
              {t('footer.players')}
            </Link>
            <Link to={infoPath('allClubs')} data-directory-link className={FOOTER_LINK}>
              {t('footer.allClubs')}
            </Link>
          </p>
        )}
      </div>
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
          <div className="t5-card t5-card-stage max-w-2xl p-8 text-center sm:p-12">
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

  // The home page asked for by its file name.
  if (pathname.endsWith('/index.html')) return <Navigate to={pathname.slice(0, -'index.html'.length)} replace />;

  return (
    <div className="min-h-screen bg-[#0d0d0d]">
      <SiteHeader
        current={onCompare ? 'compare' : address ? (address.league?.code ?? 'home') : ''}
        exact={onCompare || address?.tab.id === 'top5'}
      />

      <LanguageOffer />

      {/* Player and club pages: no match strip and no match requests. Only the site's own data files are read. */}
      {info ? (
        info.id === 'compare' ? <ComparePage /> : info.id === 'players' || info.id === 'allClubs' ? <DirectoryPage kind={info.id} /> : <HowItWorksPage />
      ) : entity ? (
        entity.kind === 'player' ? <PlayerPage key={entity.addressName} addressName={entity.addressName} /> : <ClubPage key={entity.addressName} addressName={entity.addressName} />
      ) : !address ? (
        <NotFound />
      ) : (
      <>
      <RulesNote />
      {/* The matches, with the page's ranking inside: above it on a wide screen, below it on a phone. */}
      <MatchesSection onlyLeagueId={activeView === 'league' ? selectedLeague.id : undefined} phoneBelow={activeView === 'home' && address.tab.id === 'top5' ? 768 : undefined}>
        {activeView === 'home' ? (
          /* Main Stats (social feed hidden pending redesign) */
          <div className="t5-wrap py-6">
            <TopStatsSection tab={address!.tab.id} />
          </div>
        ) : (
          <LeaguePage league={selectedLeague} tab={address!.tab.id} />
        )}
      </MatchesSection>
      </>
      )}

      <SiteFooter showLink />
    </div>
  );
}