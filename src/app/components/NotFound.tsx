import { Link } from 'react-router';
import { t } from '../text/text.mjs';

// The site's "not found" page, shown inside the app (the built 404.html says the same).
export function NotFound() {
  return (
    <main className="mx-auto max-w-[1800px] px-4 py-16 text-center text-white sm:px-6 lg:px-8">
      <h1 className="text-display text-2xl">{t('notFound.heading')}</h1>
      <p className="mt-3 text-gray-300">{t('notFound.body')}</p>
      <p className="mt-4"><Link to="/" className="underline">{t('notFound.homeLink')}</Link></p>
    </main>
  );
}
