import { useEffect } from 'react';
import { Link } from 'react-router';
import { t } from '../text/text.mjs';

// The site's "not found" page, shown inside the app (the built 404.html says the same).
export function NotFound() {
  useEffect(() => { document.title = t('notFound.title'); }, []);
  return (
    <main className="t5-wrap py-16 text-center text-white">
      <div className="t5-card t5-card-stage mx-auto max-w-2xl p-8">
        <h1 className="text-display t5-title text-white">{t('notFound.heading')}</h1>
        <p className="mt-3 text-[#c3cedb]">{t('notFound.body')}</p>
        <p className="mt-5"><Link to="/" className="t5-btn">{t('notFound.homeLink')}</Link></p>
      </div>
    </main>
  );
}
