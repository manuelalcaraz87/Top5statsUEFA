// Checks that the site shows both kinds of scores file, the one it gets today (rules v2.5)
// and the new one (rules v3.0), in English and Spanish:   node tests/rules-v3-test.mjs
//
// It draws the real components to HTML (no browser) from two small fixtures in tests/fixtures/
// (one entry per category and list, cut from real files) and checks, for a club, a striker, a
// defender and a goalkeeper: how many ingredients are shown, in what order, with what weights and
// what labels, the "few matches" mark, the wording chosen for each version, and that nothing
// reads or needs penaltiesSaved.
import { createServer } from 'vite';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noteIsDue, noteDay, RULES_UPDATED_ON } from '../src/app/data/rulesNote.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
let failures = 0;
const check = (label, ok, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${label}${ok || !detail ? '' : `\n      ${detail}`}`); if (!ok) failures++; };
const fixture = name => JSON.parse(readFileSync(join(root, 'tests/fixtures', name), 'utf8'));
const FILES = { '2.5': fixture('scores-v25.json'), '3.0': fixture('scores-v30.json') };

const server = await createServer({
  root, configFile: false, logLevel: 'silent', appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  plugins: [(await import('@vitejs/plugin-react')).default()],
});
const load = path => server.ssrLoadModule(path);

try {
  const { createElement: h } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { StaticRouter } = await load('react-router');
  const scores = await load('/src/app/services/scoresService.ts');
  const panels = await load('/src/app/components/top5/panels.tsx');
  const shared = await load('/src/app/components/top5/shared.tsx');
  const top5 = await load('/src/app/components/top5/top5Data.ts');
  const charts = await load('/src/app/components/top5/charts.tsx');
  const matchPanel = await load('/src/app/components/MatchPanel.tsx');
  const { t } = await load('/src/app/text/text.mjs');
  const { formatOneDecimal } = await load('/src/app/text/format.mjs');

  // React 18 warns that layout effects do nothing on a server; that is not a problem here.
  const quiet = fn => { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } };
  const inLanguage = (language, fn) => { globalThis.location = { pathname: language === 'es' ? '/es/' : '/' }; return fn(); };
  const render = el => quiet(() => renderToStaticMarkup(h(StaticRouter, { location: '/' }, el)));
  const flat = html => html.replace(/<[^>]+>/g, '|').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/\|+/g, '|');

  // ── Which rules a file was made under: read from the data, in one place ────
  check('v2.5 fixture is read as rules 2.5, v3.0 fixture as 3.0, no file as 2.5',
    scores.rulesVersionOf(FILES['2.5']) === '2.5' && scores.rulesVersionOf(FILES['3.0']) === '3.0' && scores.rulesVersionOf(null) === '2.5');
  check('the rulesVersion field decides; the xgDiffPerGame test is only the fallback when the field is missing',
    FILES['3.0'].rulesVersion === '3.0' && FILES['2.5'].rulesVersion === undefined
    && scores.rulesVersionOf({ ...FILES['3.0'], rulesVersion: undefined, categories: FILES['3.0'].categories }) === '3.0'
    && scores.rulesVersionOf({ ...FILES['3.0'], rulesVersion: '2.5' }) === '2.5'
    && scores.rulesVersionOf({ ...FILES['2.5'], rulesVersion: '3.0' }) === '3.0');
  check('player and club page files are decided from their own field alone',
    scores.rulesVersionOfPageFile({ rulesVersion: '3.0', views: {} }) === '3.0' && scores.rulesVersionOfPageFile({ views: {} }) === '2.5'
    && scores.rulesVersionOfPageFile({ rulesVersion: '2.5' }) === '2.5' && scores.rulesVersionOfPageFile(null) === '2.5');
  const pageSource = ['PlayerPage', 'ClubPage'].map(n => readFileSync(join(root, `src/app/components/player/${n}.tsx`), 'utf8')).join('\n');
  check('player and club pages do not use the scores file for wording', !/useScores|useRulesVersion|loadScores|HowCalculatedFromFile|<RulesNote \/>/.test(pageSource));

  // ── The words for the new ingredients (the owner's glossary), both languages ─
  const GLOSSARY_ES = {
    shots90: 'Tiros cada 90 min',
    onPitchConceded90: 'Goles recibidos por su equipo cada 90 min con él en el campo',
    xgDiffPerGame: 'Diferencia de goles esperados por partido',
    'xgDiffPerGame@champions-league': 'Diferencia de goles esperados por partido en la Champions League',
    sotDiffPerGame: 'Diferencia de tiros a gol por partido',
    'sotDiffPerGame@champions-league': 'Diferencia de tiros a gol por partido en la Champions League',
  };
  for (const [id, expected] of Object.entries(GLOSSARY_ES)) {
    const [key, list] = id.split('@');
    const item = { key, label: 'ENGLISH FROM THE FILE' };
    const es = inLanguage('es', () => [scores.ingredientName(item, list ?? 'overall'), scores.ingredientName(item, list ?? 'overall', true)]);
    const en = inLanguage('en', () => [scores.ingredientName(item, list ?? 'overall'), scores.ingredientName(item, list ?? 'overall', true)]);
    check(`Spanish label for ${id}`, es[0] === expected, es[0]);
    check(`Spanish short form for ${id} exists and is not the file's English`, es[1] !== item.label && es[1].length > 0 && es[1].length <= expected.length, es[1]);
    check(`English label and short form for ${id} come from the wording file`, en[0] !== item.label && en[1] !== item.label && en[1].length <= en[0].length, en.join(' / '));
  }
  check('the old defender ingredient is still worded for now', inLanguage('en', () => scores.ingredientName({ key: 'teamConcededPerMatch', label: 'x' }, 'overall')) === 'Team goals conceded per match');

  // ── Ingredient lists: count, order, weights, labels, in both languages ─────
  const CASES = [
    { name: 'club (all competitions)', cat: 'club', id: 'clubs', list: 'overall', n: { '2.5': 3, '3.0': 5 }, spider: true },
    { name: 'club (Champions League)', cat: 'club', id: 'clubs', list: 'champions-league', n: { '2.5': 2, '3.0': 4 }, spider: { '2.5': false, '3.0': true } },
    { name: 'striker', cat: 'striker', id: 'strikers', list: 'overall', n: { '2.5': 4, '3.0': 5 }, spider: true },
    { name: 'defender', cat: 'defender', id: 'defenders', list: 'overall', n: { '2.5': 6, '3.0': 6 }, spider: true },
    { name: 'goalkeeper', cat: 'goalkeeper', id: 'goalkeepers', list: 'overall', n: { '2.5': 4, '3.0': 4 }, spider: true },
  ];
  const entryOf = (version, c) => {
    const e = FILES[version].categories[c.cat][c.list][0];
    return {
      key: `${c.list}-${c.id}-${e.rank}-${e.name}`, name: e.name, club: e.club, league: '', top5Score: e.score,
      opponentsFaced: null, stats: [], ingredients: e.ingredients, badge: null, form: null, championsLeague: null,
      fewMatches: e.fewMatches === true,
    };
  };
  for (const version of ['2.5', '3.0']) {
    for (const c of CASES) {
      for (const language of ['en', 'es']) {
        const entry = entryOf(version, c);
        const file = FILES[version].categories[c.cat][c.list][0].ingredients;
        const html = inLanguage(language, () => render(h(panels.WhyPanel, { entries: [entry], chosenIndex: 0, onChoose: () => {}, category: top5.CATEGORIES[c.id] })));
        const text = flat(html);
        const label = `${c.name}, rules ${version}, ${language}`;
        check(`${label}: ${c.n[version]} ingredients drawn`, file.length === c.n[version] && (html.match(/data-spoke-key/g) ?? []).length + (html.match(/role="meter"/g) ?? []).length === c.n[version]);
        const wantSpider = typeof c.spider === 'object' ? c.spider[version] : c.spider;
        check(`${label}: ${wantSpider ? 'spider graph list' : 'bars'}`, wantSpider ? html.includes('data-spoke-key') : html.includes('role="meter"'));
        // The rows, in the file's order, each with its weight and score from the file.
        let from = 0, ok = true, detail = '';
        file.forEach((item, i) => {
          const name = inLanguage(language, () => scores.ingredientName(item, c.list, true));
          const weight = inLanguage(language, () => scores.formatWeight(item.weight));
          const weightText = inLanguage(language, () => t('whyPanel.weightOfScore', { weight }));
          const shown = formatOneDecimal(language, item.score);
          const row = wantSpider ? `|${i + 1}|${name}| · ${weightText}|${shown}|` : `|${name}|${weightText}|${shown}|`;
          const at = text.indexOf(row, from);
          if (at < 0) { ok = false; detail += `missing ${row} `; } else from = at;
        });
        check(`${label}: order, weights, labels and scores follow the file`, ok, detail);
        check(`${label}: weights add up to 100`, Math.abs(file.reduce((sum, i) => sum + i.weight, 0) - 100) < 0.01);
        if (language === 'es') {
          const english = file.filter(item => inLanguage('es', () => scores.ingredientName(item, c.list)) === item.label);
          check(`${label}: no ingredient left in English`, english.length === 0, english.map(i => i.key).join(', '));
        }
      }
    }
  }
  check('the new keys come in the file in the order the handover gives', (() => {
    const keys = c => FILES['3.0'].categories[c.cat][c.list][0].ingredients.map(i => i.key).join();
    return keys(CASES[0]) === 'leaguePointsPerGame,goalDifferencePerGame,xgDiffPerGame,sotDiffPerGame,lastFivePoints'
      && keys(CASES[1]) === 'pointsPerGame,goalDifferencePerGame,xgDiffPerGame,sotDiffPerGame'
      && keys(CASES[2]) === 'strikerGoals90,shotsOn90,shots90,assists90,keyPasses90'
      && keys(CASES[3]).startsWith('tacklesInterceptions90,duelsWonPct,onPitchConceded90');
  })());

  // ── The "few matches" mark ─────────────────────────────────────────────────
  for (const language of ['en', 'es']) {
    const mark = language === 'es' ? 'Pocos partidos' : 'Few matches';
    const tip = {
      en: { player: 'His club has played fewer than 8 Champions League matches this season.', club: 'This club has played fewer than 8 Champions League matches this season.' },
      es: { player: 'Su club ha jugado menos de 8 partidos de la Champions League esta temporada.', club: 'Este club ha jugado menos de 8 partidos de la Champions League esta temporada.' },
    }[language];
    const ring = (version, c, subject) => inLanguage(language, () => render(h(charts.ScoreRing, { score: 50, colour: '#fff', fewMatches: FILES[version].categories[c.cat][c.list][0].fewMatches ? subject : undefined })));
    const chip = (version, c, subject) => inLanguage(language, () => render(h(charts.ScoreChip, { score: 50, colour: '#fff', fewMatches: FILES[version].categories[c.cat][c.list][0].fewMatches ? subject : undefined })));
    const v3 = ring('3.0', CASES[1], 'club');
    check(`few matches (${language}): Champions League club in a v3.0 file shows the mark as a button with the tooltip for screen readers`,
      v3.includes(`<button`) && flat(v3).includes(`|${mark}|`) && v3.includes(tip.club) && v3.includes('aria-describedby'));
    check(`few matches (${language}): the same mark beside a table score chip`, flat(chip('3.0', CASES[1], 'club')).includes(`|${mark}|`));
    check(`few matches (${language}): a player's tooltip speaks of "his" club`, flat(ring('3.0', { cat: 'striker', list: 'champions-league' }, 'player')).includes(tip.player));
    check(`few matches (${language}): a missing field (v2.5, or any list but the Champions League) means no mark`,
      !ring('2.5', CASES[1], 'club').includes('button') && !ring('3.0', CASES[0], 'club').includes('button') && !chip('2.5', CASES[1], 'club').includes('button'));
  }
  check('few matches never changes a score or a rank', FILES['3.0'].categories.club['champions-league'][0].fewMatches === true && entryOf('3.0', CASES[1]).top5Score === FILES['3.0'].categories.club['champions-league'][0].score);

  // The match panel leader: mark on Champions League leaders only; a goalkeeper with no penaltiesSaved anywhere is fine.
  for (const version of ['2.5', '3.0']) {
    const e = FILES[version].categories.goalkeeper['champions-league'][0];
    const leader = {
      category: 'goalkeeper', name: e.name, addressName: null, club: e.club, clubAddressName: null, score: e.score, rank: e.rank,
      fewMatches: e.fewMatches === true, stats: [e.stats.saves, e.stats.savePct, e.stats.cleanSheets],
      change: { played: true, matchStats: e.change?.matchStats ?? { saves: 3, cleanSheets: 0 }, rankBefore: 4, scoreBefore: 40, previousLeader: null },
    };
    const noPenalties = { ...leader, change: { ...leader.change, matchStats: { saves: 3, cleanSheets: 0 } } };
    let html = '';
    let threw = null;
    try { html = inLanguage('en', () => render(h(matchPanel.PlayerSide, { category: 'goalkeeper', player: noPenalties, align: 'left', viewLeague: 'ucl' }))); } catch (err) { threw = err; }
    check(`match panel (rules ${version}): a goalkeeper whose match numbers have no penaltiesSaved draws without error`, !threw && flat(html).includes('Saves|') || flat(html).includes('Saves'), String(threw));
    check(`match panel (rules ${version}): Champions League leader ${version === '3.0' ? 'has' : 'has no'} the few matches mark`, html.includes('data-few-matches') === (version === '3.0'));
    const lines = inLanguage('en', () => matchPanel.changeLines('goalkeeper', leader, 'goalkeeper', ['Saves', 'Save %', 'Clean sheets', 'Goals conceded per match', 'Matches played']));
    check(`match panel (rules ${version}): no "penalties saved" line, with the field present or absent`, !lines.join(' ').toLowerCase().includes('penalt'));
  }
  const sources = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(tsx?|mjs|json)$/.test(name)) sources.push(path);
    }
  })(join(root, 'src'));
  check('nothing in src reads or words penaltiesSaved', sources.every(f => !readFileSync(f, 'utf8').includes('penaltiesSaved')));

  // ── Explanations: v3.0 wording only for a v3.0 file ────────────────────────
  const explain = (language, id, inCompetition, leagueId, rules) => inLanguage(language, () => flat(render(h(shared.HowCalculatedText, {
    id, inCompetition, list: scores.listForLeague(leagueId), ingredients: null, rules,
  }))));
  const DNP = { en: 'a day he did not play', es: 'un día en que no jugó' };
  const ONLY = { en: 'a score changes only when he plays', es: 'una calificación solo cambia cuando juega' };
  for (const language of ['en', 'es']) {
    const home25 = explain(language, 'strikers', false, undefined, '2.5');
    const home30 = explain(language, 'strikers', false, undefined, '3.0');
    check(`explanations (${language}): v2.5 players text is today's and does not say a score can move on a day he did not play`, home25.toLowerCase().includes(ONLY[language]) && !home25.includes(DNP[language]));
    check(`explanations (${language}): v3.0 players text says a score can move on a day he did not play, and not "only when he plays"`, home30.includes(DNP[language]) && !home30.toLowerCase().includes(ONLY[language]));
    check(`explanations (${language}): v3.0 club text names expected goals and shots on target`, /goles esperados|expected goals/.test(explain(language, 'clubs', false, undefined, '3.0')) && /tiros a gol|shots on target/.test(explain(language, 'clubs', true, 'epl', '3.0')));
    check(`explanations (${language}): v3.0 Champions League texts speak of "few matches", league texts do not`,
      /ocos partidos|few matches/.test(explain(language, 'strikers', true, 'ucl', '3.0')) && /ocos partidos|few matches/.test(explain(language, 'clubs', true, 'ucl', '3.0'))
      && !/ocos partidos|few matches/.test(explain(language, 'strikers', true, 'epl', '3.0')) && !/ocos partidos|few matches/.test(explain(language, 'clubs', true, 'epl', '3.0')));
    check(`explanations (${language}): v2.5 texts never speak of "few matches"`, !/ocos partidos|few matches/.test(['clubs', 'goalkeepers'].map(id => explain(language, id, true, 'ucl', '2.5')).join(' ')));
  }
  const spanish = ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'].flatMap(id => [false, true].map(inC => explain('es', id, inC, inC ? 'ucl' : undefined, '3.0'))).join(' ');
  check('Spanish v3.0 texts say "calificación", "torneo", "clasificación", never "ranking"', !/ranking/i.test(spanish) && /calificaci/.test(spanish));
  const es = JSON.parse(readFileSync(join(root, 'src/app/text/es.json'), 'utf8'));
  const waiting = JSON.stringify([es.explanationsV3, es.howItWorks, es.fewMatches, es.rulesNote]);
  check('Spanish wording for this task has no "ranking", "puntuación" or "competición"', !/ranking|puntuaci[oó]n|competici[oó]n/i.test(waiting));
  check('the five category texts and the two limits are kept in both wording files', ['clubs', 'strikers', 'creators', 'defenders', 'goalkeepers'].every(k => es.howItWorks[k]) && es.howItWorks.limits.goalkeepers && es.howItWorks.limits.expectedGoals);

  // ── The one-line note ──────────────────────────────────────────────────────
  check('the note date is the day the data switched to v3.0', RULES_UPDATED_ON === '2026-12-20');
  check('an empty date shows nothing', !noteIsDue(''));
  const { RulesNoteView } = await load('/src/app/components/RulesNote.tsx');
  const noteHtml = (language, rules, date, now) => inLanguage(language, () => render(h(RulesNoteView, { rules, day: date, now })));
  const during = new Date('2026-12-25T10:00:00Z');
  const expected = { en: 'Scores were recalculated with updated rules on Dec 20, 2026.', es: 'Las calificaciones se recalcularon con reglas actualizadas el 20 dic 2026.' };
  for (const language of ['en', 'es']) {
    const html = noteHtml(language, '3.0', '2026-12-20', during);
    check(`the ${language} note says: ${expected[language]}`, flat(html).includes(expected[language]), flat(html));
    check(`the ${language} note has a close button`, /data-rules-note/.test(html) && /<button/.test(html));
  check(`the ${language} note is hidden for v2.5, after 14 days and before the day`, !noteHtml(language, '2.5', '2026-12-20', during) && !noteHtml(language, '3.0', '2026-12-20', new Date('2027-01-03T00:00:00Z')) && !noteHtml(language, '3.0', '2026-12-20', new Date('2026-12-19T23:00:00Z')));
  }
  check('English and Spanish notes differ and Spanish does not say "ranking"', flat(noteHtml('en', '3.0', '2026-12-20', during)) !== flat(noteHtml('es', '3.0', '2026-12-20', during)) && !/ranking/i.test(noteHtml('es', '3.0', '2026-12-20', during)));
  const day = new Date('2027-01-05T00:00:00Z');
  check('the note shows from the day itself for 14 days, then stops', noteIsDue('2027-01-05', new Date(day.getTime() + 3600e3)) && noteIsDue('2027-01-05', new Date(day.getTime() + 13.99 * 864e5)) && !noteIsDue('2027-01-05', new Date(day.getTime() + 14 * 864e5)) && !noteIsDue('2027-01-05', new Date(day.getTime() - 1)));
  check('a date that is not a real day shows nothing', noteDay('2027-02-30') === null && noteDay('soon') === null && !noteIsDue('05/01/2027', day));
} finally {
  await server.close();
}
console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
