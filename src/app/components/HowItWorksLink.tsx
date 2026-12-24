import { Link } from 'react-router';
import { infoPath } from '../data/addresses.mjs';
import { t } from '../text/text.mjs';

/** "How the Top5 Score works": a link to the page. `textKey` is the wording key of the link text. */
export function HowItWorksLink({ textKey = 'whyPanel.howLink', className = '' }: { textKey?: string; className?: string }) {
  return (
    <Link to={infoPath('howItWorks')} data-how-it-works-link className={`inline-flex min-h-[44px] items-center font-semibold underline underline-offset-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:inline sm:min-h-0 ${className}`}>
      {t(textKey)}
    </Link>
  );
}
