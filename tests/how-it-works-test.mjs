// The "How it works" page: its weights come from the scores file at build time, the page never loads that file,
// and its words exist in both languages.   Run after the build and scripts/make-pages.mjs:   node tests/how-it-works-test.mjs
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deriveHowItWorks, weightsFor, HOW_IT_WORKS_FILE, PAGE_CATEGORIES } from '../src/app/data/howItWorks.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
let failures = 0;
function check(label, ok) { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}`); if (!ok) failures++; }
const read = path => readFileSync(root + path, 'utf8');
const en = JSON.parse(read('src/app/text/en.json'));
const es = JSON.parse(read('src/app/text/es.json'));

// ── The derived file against the scores file ────────────────────────────────
const scoresPath = root + 'dist/data/scores.json';
const derivedPath = root + 'dist/' + HOW_IT_WORKS_FILE;
check('dist/data/scores.json is present', existsSync(scoresPath));
check(`dist/${HOW_IT_WORKS_FILE} was written and is small (a few kB)`, existsSync(derivedPath) && statSync(derivedPath).size < 10_000);
if (existsSync(scoresPath) && existsSync(derivedPath)) {
  const scores = JSON.parse(readFileSync(scoresPath, 'utf8'));
  const file = JSON.parse(readFileSync(derivedPath, 'utf8'));
  check('the file says which rules the weights are from', file.rulesVersion === (scores.rulesVersion ?? null));
  for (const [category, lists] of Object.entries(scores.categories)) {
    let wrong = 0, total = 0;
    for (const [list, entries] of Object.entries(lists)) {
      for (const entry of entries) {
        if (!entry.ingredients?.length) continue;
        total++;
        const got = weightsFor(file, category, list);
        if (!got || JSON.stringify(got) !== JSON.stringify(entry.ingredients.map(i => ({ key: i.key, weight: i.weight })))) wrong++;
      }
    }
    check(`${category}: the file's weights equal the scores file's, for every entry of every view (${total} entries)`, total > 0 && wrong === 0);
    check(`${category}: the weights add up to 100`, Math.abs((weightsFor(file, category) ?? []).reduce((s, w) => s + w.weight, 0) - 100) < 0.01);
  }
}

// ── Building the file: a bad or missing category is left out ────────────────
const sample = (weights) => ({ ingredients: weights.map((weight, i) => ({ key: `k${i}`, weight })) });
const built = deriveHowItWorks({ rulesVersion: '3.1', categories: {
  club: { overall: [sample([60, 40])], 'champions-league': [sample([100])], france: [sample([60, 40])] },
  striker: { overall: [sample([60, 30])] },
  goalkeeper: { overall: [] },
} });
check('a category whose weights do not add up to 100 is left out', !('striker' in built.categories));
check('a category with no entries is left out, and so is an absent one', !('goalkeeper' in built.categories) && !('defender' in built.categories));
check('a view is kept only where it differs from the overall view', Object.keys(built.categories.club).join() === 'overall,champions-league');
check('an empty or unreadable scores file gives no categories', Object.keys(deriveHowItWorks(null).categories).length === 0 && Object.keys(deriveHowItWorks({}).categories).length === 0);

// ── The page never loads scores.json; the weights are not typed into the wording ─
const page = read('src/app/components/HowItWorksPage.tsx');
check('the page does not use the scores loaders', !/useScores|useRulesVersion|loadScores|SCORES_URL|data\/scores/.test(page));
check('the page loads the derived file', page.includes('HOW_IT_WORKS_FILE'));
check('the page draws no bars when the file or the category is missing', /overall && <WeightBars/.test(page) && /useState<HowItWorksFile \| null>\(null\)/.test(page));
const leaves = (node, out = []) => { for (const v of Object.values(node)) typeof v === 'string' ? out.push(v) : leaves(v, out); return out; };
for (const [name, text] of [['en', en], ['es', es]]) {
  const words = leaves(text.howItWorksPage).join('\n');
  check(`${name}: no weight is typed into the page's wording`, !/\d+(\.\d+)?\s?%/.test(words) && !/\b(45|55|40|35|25|30)\b/.test(words.replace(/\b(50|90|100|120)\b/g, '')));
  check(`${name}: the page names no data provider`, !/football-data|api-football|sportmonks/i.test(words));
}
check('es: Mexican wording ("calificación", "clasificación"; never "ranking" or "vosotros")', !/ranking|vosotros|puntuación/i.test(leaves(es.howItWorksPage).join('\n')) && /calificación/.test(es.howItWorksPage.whatIs.scale) && /clasificación/.test(es.howItWorksPage.shared.minutes));
check('the page reuses the category texts and the two limits of the wording files', page.includes('howItWorksKey(') && page.includes("'howItWorks.limits.goalkeepers'") && page.includes("'howItWorks.limits.expectedGoals'"));
check('both languages have the same page keys', JSON.stringify(Object.keys(en.howItWorksPage)) === JSON.stringify(Object.keys(es.howItWorksPage)));
check('the history lists three changes, newest first', JSON.stringify(Object.keys(en.howItWorksPage.history).slice(1)) === '["v31","v30","v20"]' && /2026-12-20[\s\S]*2026-12-20[\s\S]*2026-12-05/.test(page));

// ── The links ───────────────────────────────────────────────────────────────
check('"Why this score" links to the page on the home lists and on player and club pages', read('src/app/components/top5/panels.tsx').includes('<HowItWorksLink />') && read('src/app/components/player/PageParts.tsx').includes('<HowItWorksLink />'));
check('the footer links to the page', read('src/app/App.tsx').includes('footer.howItWorks') && read('src/app/App.tsx').includes('<SiteFooter showLink />'));
check('the link text exists in both languages', [en, es].every(x => x.whyPanel.howLink && x.footer.howItWorks));

if (failures) { console.log(`\n${failures} check(s) failed.`); process.exit(1); }
console.log('\nAll How it works checks pass.');
