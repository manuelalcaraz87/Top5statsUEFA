import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { entityPath } from '../data/addresses.mjs';
import { roleLinkSearch } from '../data/playerPage.mjs';

/**
 * A player's or a club's name as a link to its page. With no address the name
 * is plain text, exactly as before: never a link that goes nowhere.
 */
export function EntityLink({ kind, addressName, role, className = '', children }: {
  kind: 'player' | 'club';
  addressName?: string | null;
  /** The list the name was clicked in (a tab id: strikers, creators ...). A player's page opens on that role. */
  role?: string;
  className?: string;
  children: ReactNode;
}) {
  if (!addressName) return <span className={className}>{children}</span>;
  return (
    <Link
      to={{ pathname: entityPath(kind, addressName), search: kind === 'player' && role ? roleLinkSearch(role) : '' }}
      className={`${className} underline-offset-2 hover:underline focus:outline-none focus-visible:underline focus-visible:ring-1 focus-visible:ring-white/60`}
    >
      {children}
    </Link>
  );
}
