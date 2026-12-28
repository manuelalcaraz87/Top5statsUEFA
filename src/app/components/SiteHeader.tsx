// The frame's top: the logo, the search box, the language switch and, under them, the menu (All Europe, the six competitions,
// Compare). Every entry is a real link to its address. The menu never scrolls: it wraps (two rows on a phone).
import { Link } from 'react-router';
import { addressPath, infoPath, LEAGUE_ADDRESSES } from '../data/addresses.mjs';
import { LanguageSwitch } from './LanguageSwitch';
import { SiteLogo } from './SiteLogo';
import { SiteSearch } from './SiteSearch';
import { t } from '../text/text.mjs';

/**
 * `current` is the part of the menu the page belongs to: "home" (All Europe), a league code, "compare", or "" for a page that is
 * in none (player, club, directories, How it works). `exact` is false for a category tab under that entry: the tab is marked in
 * the tab bar, the menu only says which section it is in.
 */
export function SiteHeader({ current, exact }: { current: string; exact: boolean }) {
  const items = [
    { id: 'home', to: '/', label: t('header.allEurope') },
    ...LEAGUE_ADDRESSES.map(l => ({ id: l.code, to: addressPath(l.slug), label: t(`leagues.${l.code}.name`) })),
    { id: 'compare', to: infoPath('compare'), label: t('compare.nav') },
  ];
  return (
    <header className="t5-wrap flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-4">
      <Link to="/" className="flex min-h-[44px] items-center gap-2.5" data-home-link>
        <SiteLogo size={34} />
        <span className="text-display text-2xl text-[#f1f5f9]">
          TOP<span style={{ color: '#f4c95d' }}>5</span>STATS
        </span>
      </Link>
      <div className="ml-auto flex min-w-0 flex-[1_1_220px] items-center justify-end gap-4 sm:max-w-[440px]">
        <SiteSearch />
        <LanguageSwitch />
      </div>
      <nav aria-label={t('header.menu')} className="t5-menu">
        {items.map(item => (
          <Link
            key={item.id}
            to={item.to}
            aria-current={current === item.id ? (exact ? 'page' : 'true') : undefined}
            {...(item.id === 'compare' ? { 'data-nav-compare': true } : {})}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
