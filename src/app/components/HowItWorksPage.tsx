// "How the Top5 Score works": a plain-English page for fans. The weights come from one small file made at build
// time (data-derived/how-it-works.json, see scripts/make-pages.mjs); this page never loads scores.json.
// Without the file, or for a category the file lacks, the section's text is shown without the bars.
import { useEffect, useState } from 'react';
import { HOW_IT_WORKS_FILE, PAGE_CATEGORIES, weightsFor, type HowItWorksFile, type HowItWorksWeight } from '../data/howItWorks.mjs';
import { formatDate } from '../text/format.mjs';
import { pageLanguage, t } from '../text/text.mjs';
import { formatWeight, ingredientName, type ScoreList } from '../services/scoresService';
import { CATEGORY_COLOURS } from './top5/categoryColours';
import { howItWorksKey } from './top5/shared';

type CategoryId = (typeof PAGE_CATEGORIES)[number]['id'];

/** The derived weights file: null until it arrives, and null for good when it is missing or unreadable. */
function useHowItWorksFile(): HowItWorksFile | null {
  const [file, setFile] = useState<HowItWorksFile | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/${HOW_IT_WORKS_FILE}`)
      .then(r => (r.ok ? r.json() : null))
      .then(json => { if (live && json && typeof json === 'object' && json.categories) setFile(json); })
      .catch(() => { /* no bars */ });
    return () => { live = false; };
  }, []);
  return file;
}

/** The 0 to 100 scale with 50 and 90 marked. */
function ScaleDrawing() {
  const marks = [{ at: 50, colour: '#9CA3AF', label: t('howItWorksPage.whatIs.typical') }, { at: 90, colour: '#ffffff', label: t('howItWorksPage.whatIs.best') }];
  return (
    <figure className="mt-4" data-scale-drawing>
      <div role="img" aria-label={t('howItWorksPage.whatIs.drawingLabel')} className="flex items-start gap-2 text-xs tabular-nums text-gray-300">
        <span className="-mt-1">0</span>
        <div className="min-w-0 flex-1">
          <div className="relative h-2 rounded-full bg-gradient-to-r from-[#2a2c33] to-[#6b7280]">
            {marks.map(m => (
              <span key={m.at} className="absolute top-1/2 h-5 w-1 rounded-full" style={{ left: `${m.at}%`, backgroundColor: m.colour, transform: 'translate(-50%, -50%)' }} />
            ))}
          </div>
          <div className="relative mt-3 h-4" aria-hidden="true">
            {marks.map(m => <span key={m.at} className="absolute font-bold text-white" style={{ left: `${m.at}%`, transform: 'translateX(-50%)' }}>{m.at}</span>)}
          </div>
        </div>
        <span className="-mt-1">100</span>
      </div>
      <figcaption className="mt-3 space-y-1 text-sm text-gray-300">
        {marks.map(m => (
          <p key={m.at} className="flex items-baseline gap-2">
            <span aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0 translate-y-px rounded-full" style={{ backgroundColor: m.colour }} />
            <span><b className="tabular-nums text-white">{m.at}</b> · {m.label}</span>
          </p>
        ))}
      </figcaption>
    </figure>
  );
}

/** One horizontal bar per ingredient; the bar's width is its weight, out of 100%. */
function WeightBars({ weights, list, colour, categoryLabel }: { weights: HowItWorksWeight[]; list: ScoreList; colour: string; categoryLabel: string }) {
  return (
    <ul className="mt-3 space-y-2.5" data-weight-bars>
      {weights.map(({ key, weight }) => {
        const label = ingredientName({ key, label: key }, list);
        return (
          <li key={key} data-weight-row={key} data-weight={weight}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 text-gray-200">{label}</span>
              <span className="shrink-0 font-bold tabular-nums text-white">{formatWeight(weight)}</span>
            </div>
            <div
              role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={weight}
              aria-label={t('whyPanel.meterLabel', { label: `${categoryLabel}: ${label}`, weight: formatWeight(weight) })}
              className="mt-1 h-2 overflow-hidden rounded-full bg-[#2a2c33]"
            >
              <div className="h-full rounded-full" style={{ width: `${weight}%`, backgroundColor: colour }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function CategorySection({ id, file: category, data }: { id: CategoryId; file: string; data: HowItWorksFile | null }) {
  const colour = CATEGORY_COLOURS[id];
  const label = t(`categories.${id}.label`);
  const overall = weightsFor(data, category, 'overall');
  const champions = data?.categories?.[category]?.['champions-league'] ?? null;
  const rules = data?.rulesVersion === '3.0' || data?.rulesVersion === '2.5' ? data.rulesVersion : '3.1';
  return (
    <section className="border-t border-gray-800 pt-4 first:border-t-0 first:pt-0" aria-labelledby={`how-${id}`} data-category={id}>
      <h3 id={`how-${id}`} className="text-display flex items-center gap-2 text-base text-white">
        <span aria-hidden="true" className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: colour }} />
        {label}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-gray-300">{t(howItWorksKey(id, rules))}</p>
      {overall && <WeightBars weights={overall} list="overall" colour={colour} categoryLabel={label} />}
      {overall && champions && (
        <>
          <p className="mt-4 text-sm text-gray-300">{t('howItWorksPage.categories.championsLeagueView')}</p>
          <WeightBars weights={champions} list="champions-league" colour={colour} categoryLabel={label} />
        </>
      )}
      <p className="mt-3 text-sm text-gray-400">{t(id === 'clubs' ? 'howItWorksPage.categories.cardClubs' : 'explanationsV31.cardTotals')}</p>
    </section>
  );
}

const HISTORY = [
  { key: 'v31', day: '2026-12-20' },
  { key: 'v30', day: '2026-12-20' },
  { key: 'v20', day: '2026-12-05' },
] as const;

function Section({ id, heading, children }: { id: string; heading: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`how-${id}`} className="mt-8 rounded-xl border border-[#2a2c33] bg-[#16181d] p-4 sm:p-6" data-section={id}>
      <h2 id={`how-${id}`} className="text-display mb-3 text-lg text-white">{heading}</h2>
      {children}
    </section>
  );
}

const P = 'text-sm leading-relaxed text-gray-300';

export function HowItWorksPage() {
  const data = useHowItWorksFile();
  const language = pageLanguage();
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6" data-how-it-works>
      <h1 className="text-display text-2xl text-white sm:text-3xl">{t('howItWorksPage.heading')}</h1>
      <p className="mt-2 text-gray-300">{t('howItWorksPage.lead')}</p>

      <Section id="what" heading={t('howItWorksPage.whatIs.heading')}>
        <p className={P}>{t('howItWorksPage.whatIs.body')}</p>
        <p className={`${P} mt-2`}>{t('howItWorksPage.whatIs.scale')}</p>
        <ScaleDrawing />
      </Section>

      <Section id="shared" heading={t('howItWorksPage.shared.heading')}>
        <ul className="list-disc space-y-2 pl-5">
          {(['per90', 'tougher', 'average', 'minutes'] as const).map(k => <li key={k} className={P}>{t(`howItWorksPage.shared.${k}`)}</li>)}
        </ul>
      </Section>

      <Section id="categories" heading={t('howItWorksPage.categories.heading')}>
        <p className={`${P} mb-4`}>{t('howItWorksPage.categories.intro')}</p>
        <div className="space-y-5">
          {PAGE_CATEGORIES.map(c => <CategorySection key={c.id} id={c.id} file={c.file} data={data} />)}
        </div>
      </Section>

      <Section id="competitions" heading={t('howItWorksPage.competitions.heading')}>
        <ul className="list-disc space-y-2 pl-5">
          <li className={P}>{t('howItWorksPage.competitions.own')}</li>
          <li className={P}>{t('howItWorksPage.competitions.europe')}</li>
          <li className={P}>{t('howItWorksPage.competitions.adjustment')}</li>
          <li className={P}>{t('howItWorksPage.competitions.fewMatches', { mark: t('fewMatches.mark') })}</li>
        </ul>
      </Section>

      <Section id="changes" heading={t('howItWorksPage.changes.heading')}>
        <p className={P}>{t('howItWorksPage.changes.body')}</p>
      </Section>

      <Section id="limits" heading={t('howItWorksPage.limits.heading')}>
        <ul className="list-disc space-y-2 pl-5">
          <li className={P}>{t('howItWorks.limits.goalkeepers')}</li>
          <li className={P}>{t('howItWorks.limits.expectedGoals')}</li>
          <li className={P}>{t('howItWorksPage.limits.striker')}</li>
        </ul>
      </Section>

      <Section id="faq" heading={t('howItWorksPage.faq.heading')}>
        <dl className="space-y-4">
          {([1, 2, 3, 4, 5, 6, 7] as const).map(n => (
            <div key={n}>
              <dt className="text-sm font-bold text-white">{t(`howItWorksPage.faq.q${n}`)}</dt>
              <dd className={`${P} mt-1`}>{t(`howItWorksPage.faq.a${n}`)}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="history" heading={t('howItWorksPage.history.heading')}>
        <ol className="space-y-3">
          {HISTORY.map(({ key, day }) => (
            <li key={key} className={P}>
              <time dateTime={day} className="font-bold text-white">{formatDate(language, `${day}T12:00:00Z`, true)}</time>
              <span aria-hidden="true"> · </span>
              {t(`howItWorksPage.history.${key}`)}
            </li>
          ))}
        </ol>
      </Section>
    </main>
  );
}

