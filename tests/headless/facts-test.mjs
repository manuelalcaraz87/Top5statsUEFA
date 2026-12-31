// The plain page and the app must state the same facts. For a sample of pages of every type in both languages, every name,
// score, rank and stat value in the plain content (dist/<page>/index.html) must appear in the text the app renders when the
// same address is opened with no parameters. The number of facts that do not is printed at the end; any is a failure.
// Needs Chrome and a built site with data:   node tests/headless/facts-test.mjs   (after the build and scripts/make-pages.mjs)
// SAMPLE=<number> changes the number of player pages per language (default 24).
// A closed disclosure ("Show top 20", "Show all clubs") counts as part of the page: the app's closed tables are opened before its text is read,
// and every list in one is compared entry by entry (rank, name, club, score, stats, opponents faced) with the plain page's list.
// The home page shows one category at a time: its category buttons are pressed one after the other and, like the closed tables,
// what they show counts as part of the page. Its stat cells are compared too.
// The home page is read a second time on a phone (390 px), where there is no list of cards: each of the five rows is tapped
// and its panel read, so every entry's season totals must still be there to see. A competition's clubs have no such list at
// any width, so there each club is chosen and its panel read in the same way.
import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openPage } from './cdp.mjs';
import { LEAGUE_ADDRESSES, TAB_ADDRESSES, addressPath, entityPath, infoPath, publicPath, tabSlug } from '../../src/app/data/addresses.mjs';

const root = process.env.SITE_DIR ?? fileURLToPath(new URL('../../dist/', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let path = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  let status = 200;
  if (!existsSync(path)) { path = join(root, '404.html'); status = 404; }
  res.writeHead(status, { 'content-type': types[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(path).pipe(res);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

// ── Which pages ──────────────────────────────────────────────────────────────────────────────
const read = file => JSON.parse(readFileSync(join(root, 'data', file), 'utf8'));
const players = read('players-index.json').players;
const clubs = read('clubs-index.json').clubs;
const roleCount = p => { try { const f = read(`players/${p.addressName}.json`); return new Set(Object.values(f.views).flatMap(v => Object.keys(v ?? {}))).size; } catch { return 0; } };
const SAMPLE = Number(process.env.SAMPLE ?? 24);
// A spread of players: fixed ones that matter, players with more than one role, players not ranked now, then every n-th.
const must = ['lamine-yamal-386828', 'benoit-badiashile-95'];
const ranked = players.filter(p => p.currentlyRanked);
const unranked = players.filter(p => !p.currentlyRanked);
const multi = ranked.filter((_, i) => i % 7 === 0).filter(p => roleCount(p) > 1).slice(0, 4);
const pick = [...must.map(a => players.find(p => p.addressName === a)).filter(Boolean), ...multi, ...unranked.filter((_, i) => i % 97 === 0).slice(0, 3)];
for (let i = 0; pick.length < SAMPLE; i += 53) { const p = ranked[i % ranked.length]; if (!pick.includes(p)) pick.push(p); if (i > 20000) break; }
const clubPick = ['paris-saint-germain', 'barcelona', ...clubs.filter((_, i) => i % 11 === 0).map(c => c.addressName)].filter((a, i, all) => all.indexOf(a) === i && clubs.some(c => c.addressName === a)).slice(0, 10);

const paths = [];
for (const language of ['en', 'es']) {
  const add = p => paths.push({ language, path: publicPath(p, language) });
  for (const league of [null, ...LEAGUE_ADDRESSES]) for (const tab of TAB_ADDRESSES) if (!league || tab.id === 'top5' || ['strikers', 'clubs', 'goalkeepers'].includes(tab.id)) add(addressPath(league?.slug ?? '', tabSlug(tab.id, language)));
  for (const id of ['howItWorks', 'compare', 'players', 'allClubs']) add(infoPath(id, language));
  for (const p of pick) add(entityPath('player', p.addressName, language));
  for (const c of clubPick) add(entityPath('club', c, language));
}

// ── The facts of a plain page ──────────────────────────────────────────────────────────────────
const unescape = s => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const plain = html => unescape(html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
// The closed tables of a plain page: each as a list of rows, each row a list of its cells' words (the "Few matches" mark apart).
function listsOf(html) {
  const main = /<main class="sp-main">([\s\S]*?)<\/main>/.exec(html)?.[1] ?? '';
  return [...main.matchAll(/<details class="sp-disclosure" data-disclosure="([^"]+)">([\s\S]*?)<\/details>/g)].map(m => ({
    name: m[1],
    label: plain(/<summary>([\s\S]*?)<\/summary>/.exec(m[2])[1]),
    rows: [...m[2].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].slice(1).map(r => ({
      cells: [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c => plain(c[1].replace(/<span class="sp-few">[\s\S]*?<\/span>/, '')).trim()),
      few: /sp-few/.test(r[1]),
      links: [...r[1].matchAll(/href="([^"]*)"/g)].map(l => l[1]),
    })),
  }));
}
function factsOf(fullHtml) {
  // What the page shows at first; the closed tables are compared as whole lists (listsOf).
  // A streak badge sits in its row's name cell: its words are a fact of their own.
  const badges = [...fullHtml.matchAll(/ <span class="sp-badge">([^<]*)<\/span>/g)].map(m => m[1]);
  const html = fullHtml.replace(/<details[\s\S]*?<\/details>/g, '').replace(/ <span class="sp-badge">[^<]*<\/span>/g, '');
  const main = /<main class="sp-main">([\s\S]*?)<\/main>/.exec(html)?.[1] ?? '';
  const facts = [];
  const add = (kind, value, extra = {}) => { if (value !== '' && value !== '–') facts.push({ kind, value, ...extra }); };
  // (the app writes some headings in capitals with CSS, and innerText returns them that way)
  for (const m of main.matchAll(/<h1>([\s\S]*?)<\/h1>/g)) add('heading', plain(m[1]));
  for (const m of main.matchAll(/<td class="sp-score">([^<]*)<\/td>/g)) add('score', plain(m[1]));
  // A table row of a list: rank, name, club, score.
  for (const m of main.matchAll(/<tr>(<td class="sp-rank[^"]*">(\d+)<\/td>)?<th scope="row"><a [^>]*>([^<]*)<\/a><\/th>(?:<td>(?:<a [^>]*>)?([^<]*)(?:<\/a>)?<\/td>)?/g)) {
    add('name', plain(m[3]));
    if (m[2]) add('rank', m[2], { name: plain(m[3]) });
    if (m[4] && !/^[\d.,]+$/.test(m[4])) add('name', plain(m[4]));
  }
  for (const badge of badges) add('name', plain(badge));
  // The home page's top fives: the season stats of every row.
  if (fullHtml.includes('data-disclosure="top-list"') && html.includes('class="sp-num"')) for (const m of main.matchAll(/<td class="sp-num">([^<]*)<\/td>/g)) add('cell', plain(m[1]));
  // The stat tiles: label and value together, as the app lists them.
  for (const m of main.matchAll(/<div><dt>([^<]*)<\/dt><dd>([^<]*)<\/dd><\/div>/g)) add('stat', plain(m[2]), { label: plain(m[1]) });
  // "No. 3 striker in Europe. Top5 Score: 91.8."
  for (const m of main.matchAll(/<p class="sp-rankline">([\s\S]*?)<\/p>/g)) {
    const [sentence, ...rest] = plain(m[1]).split(/\.\s+/);
    add('rankline', sentence);
    for (const n of rest.join('. ').match(/\d+[.,]\d+/g) ?? []) add('score', n);
  }
  // The club page's best players and squad: "Name – role, Top5 Score 63.2, No. 3 in Europe".
  for (const m of main.matchAll(/<li>(<a [^>]*>[^<]*<\/a> –[\s\S]*?)<\/li>/g)) {
    const text = plain(m[1]);
    const [name, rest] = [text.split(' – ')[0], text.split(' – ').slice(1).join(' – ')];
    add('name', name);
    for (const piece of rest.split(/,\s+|;\s+/)) {
      if (/(No\.|N\.º)\s*\d+/.test(piece)) add('rankphrase', piece.replace(/^.*?((?:No\.|N\.º)\s*\d+.*)$/, '$1').replace(/\s*\(.*$/, '').trim());
      for (const n of piece.replace(/\(.*?\)/g, '').replace(/(?:No\.|N\.º)\s*\d+/g, '').match(/\d+[.,]\d+/g) ?? []) add('score', n);
    }
  }
  // The club's Champions League line, and the player page's note on tougher opponents.
  for (const m of main.matchAll(/<p class="sp-(cl|tougher)">([\s\S]*?)<\/p>/g)) add(m[1] === 'cl' ? 'championsLeague' : 'tougher', plain(m[2]));
  // The club's own sentence in a competition's name etc. needs no check; names of clubs in squad headings do not exist.
  for (const m of main.matchAll(/<p class="sp-lead">([\s\S]*?)<\/p>/g)) for (const a of m[1].matchAll(/<a [^>]*>([^<]*)<\/a>/g)) add('name', plain(a[1]));
  return facts;
}

// ── The app's text ──────────────────────────────────────────────────────────────────────────
const chrome = await launch(9891);
async function appText(path, width = 1280) {
  const page = await openPage(chrome.port, { width, height: 900, mobile: width < 600 });
  try {
    // The season race waits until it is near the screen, which a tab that is not in front never reports: without the
    // observer the app loads it at once (RaceCard.tsx).
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'delete window.IntersectionObserver;' });
    await page.goto(base + path);
    await page.waitFor(`!document.querySelector('[data-static-page]') && !!document.querySelector('#root > *')`, 'the app to start');
    // Wait until the app's own "Loading…" lines are gone from the page's main part (up to 12 s).
    await page.waitFor(`!/Loading…|Cargando…/.test((document.querySelector('main') ?? document.body).innerText)`, 'the page data').catch(() => {});
    await page.settle(1500);
    // Closed disclosures: read the lists in them from the page as it stands, then open them so the page's text includes them.
    // On a competition's category page the category switch is links to the other pages: only buttons are pressed.
    const keys = await page.eval(`[...document.querySelectorAll('button[data-category-key]')].map(b => b.dataset.categoryKey)`);
    let text = '';
    const lists = [];
    for (const key of keys.length ? keys : [null]) {
      if (key) {
        await page.eval(`document.querySelector('[data-category-key="${key}"]').click()`);
        await page.settle(300);
      }
      const noList = await page.eval(`document.querySelector('[data-stage]')?.dataset.category === 'clubs' && !document.querySelector('[data-home-list]')`);
      if (width < 768 || noList) {
        const ranks = await page.eval(`[...document.querySelectorAll('[data-podium-block]')].map(b => b.dataset.rank)`);
        for (const rank of ranks) {
          // The row draws its rank as a figure; it is written here the way the list of a wider screen words it.
          const row = await page.eval(`(() => { const b = document.querySelector('[data-podium-block][data-rank="${rank}"]'); b.click(); return b.querySelector('[data-podium-name]').textContent.trim(); })()`);
          await page.settle(150);
          const word = path.startsWith('/es') ? 'NÚMERO' : 'NUMBER';
          text += `\n${word} ${rank}\n${row}\n` + await page.eval('document.body.innerText');
        }
      }
      // Wait for the season race's table.
      if (await page.eval(`!!document.querySelector('[data-race] [data-race-legend] li')`)) {
        await page.waitFor(`!!document.querySelector('[data-race-table], [data-race-error]')`, 'the season race');
      }
      const read = await readShown(page);
      text += '\n' + read.text;
      lists.push(...read.lists);
    }
    // A competition's club table is on the page under every category: count it once.
    const seen = new Set();
    return { text, lists: lists.filter(l => l.name !== 'clubs-table' || (!seen.has(l.name) && seen.add(l.name))) };
  } finally { await page.close(); }
}
/** The text and the closed tables of what the page shows now. */
async function readShown(page) {
    const lists = await page.eval(`[...document.querySelectorAll('details[data-disclosure]')].map(d => {
      return {
        name: d.dataset.disclosure, open: d.open, label: d.querySelector('summary').textContent.trim(), expanded: d.querySelector('summary').getAttribute('aria-expanded'),
        rows: [...d.querySelectorAll('tbody tr')].map(tr => {
          const c = [...tr.cells];
          const mark = c.map(x => x.querySelector('[data-few-matches]') ? x : null).find(Boolean);
          const words = x => { const k = x.cloneNode(true); k.querySelectorAll('.sr-only,[data-few-matches],[role=img]').forEach(e => e.remove()); return k.textContent.replace(/\\s+/g, ' ').trim(); };
          return { cells: c.slice(0, -1).map(words), few: !!mark, links: [...tr.querySelectorAll('a')].map(a => a.getAttribute('href')) };
        }),
      };
    })`);
    // The club table is not a <details>: its rows are all in the page, five shown, and its button shows the rest.
    const clubs = await page.eval(`(() => {
      const d = document.querySelector('[data-disclosure="clubs-table"]'); if (!d) return null;
      const b = d.querySelector('[data-disclosure-button]');
      const words = x => { const k = x.cloneNode(true); k.querySelectorAll('.sr-only,[data-few-matches],[role=img]').forEach(e => e.remove()); return k.textContent.replace(/\\s+/g, ' ').trim(); };
      return { name: 'clubs-table', open: b.getAttribute('aria-expanded') === 'true', label: b.textContent.trim(), expanded: b.getAttribute('aria-expanded'),
        // rank, club, Top5 Score (the column between is the other rank, a live number)
        rows: [...document.querySelectorAll('[data-club-table] tbody tr')].map(tr => ({ cells: [words(tr.cells[0]), words(tr.cells[1].querySelector('p') ?? tr.cells[1]), words(tr.cells[3])], few: !!tr.querySelector('[data-few-matches]'), links: [] })) };
    })()`);
    if (clubs) lists.push(clubs);
    await page.eval(`document.querySelectorAll('details:not([open])').forEach(d => d.setAttribute('open', ''))`);
    await page.eval(`document.querySelector('[data-disclosure="clubs-table"] [data-disclosure-button][aria-expanded="false"]')?.click()`);
    await page.settle(300);
    const text = await page.eval('document.body.innerText');
    // Closed again, so the next category starts as the page does.
    await page.eval(`document.querySelectorAll('details[open]').forEach(d => d.removeAttribute('open'))`);
    await page.eval(`document.querySelector('[data-disclosure="clubs-table"] [data-disclosure-button][aria-expanded="true"]')?.click()`);
    return { text, lists };
}
const tokenIn = (text, token) => new RegExp(`(^|[^\\p{L}\\p{N}.,])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{N}])`, 'u').test(text);

function judge(fact, text) {
  switch (fact.kind) {
    case 'name': return text.includes(fact.value);
    case 'heading': return text.toLocaleLowerCase().includes(fact.value.toLocaleLowerCase());
    case 'score': return tokenIn(text, fact.value);
    case 'cell': return tokenIn(text, fact.value);
    case 'stat': { const rx = new RegExp(`${fact.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\n\\s*${fact.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`, 'u'); return rx.test(text); }
    case 'rankline': return text.includes(fact.value);
    case 'championsLeague': case 'tougher': return text.includes(fact.value);
    case 'rankphrase': return text.includes(fact.value);
    case 'rank': {
      // The app marks each card "NUMBER 3" and then the name; the nearest marker before the name must be the same number.
      // A name can appear more than once (on the home page: the podium, the panel, the list); one place must carry its number.
      for (let at = text.indexOf(`\n${fact.name}\n`); at >= 0; at = text.indexOf(`\n${fact.name}\n`, at + 1)) {
        const marker = [...text.slice(0, at).matchAll(/NUMBER (\d+)|NÚMERO (\d+)/gi)].pop();
        if (marker && (marker[1] ?? marker[2]) === fact.value) return true;
      }
      return false;
    }
    default: return false;
  }
}

// ── Run ─────────────────────────────────────────────────────────────────────────────────────
const queue = paths.filter(p => !process.env.ONLY || p.path.includes(process.env.ONLY)); // ONLY=<part of an address> runs just those pages
for (const p of paths.filter(p => p.path === '/' || p.path === '/es/')) if (!process.env.ONLY || p.path.includes(process.env.ONLY)) queue.push({ ...p, width: 390 });
const results = [];
async function worker() {
  for (let item = queue.shift(); item; item = queue.shift()) {
    const file = join(root, item.path.slice(1), 'index.html');
    const facts = factsOf(readFileSync(file, 'utf8'));
    const { text, lists } = await appText(item.path, item.width);
    const bad = facts.filter(f => !judge(f, text));
    // The closed tables, entry by entry. (A club table's other columns hold live numbers in the app and the file's in the plain page: rank, name and score are compared.)
    const plainLists = listsOf(readFileSync(file, 'utf8'));
    if (plainLists.length !== lists.length) bad.push({ kind: 'lists', value: `${plainLists.length} closed tables in the plain page, ${lists.length} in the app` });
    for (const [nth, want] of plainLists.entries()) {
      // A page with several categories has one closed table per category, in the same order in the plain page and the app.
      const got = lists.filter(l => l.name === want.name)[plainLists.slice(0, nth).filter(l => l.name === want.name).length];
      if (!got) { bad.push({ kind: 'list', value: want.name }); continue; }
      facts.push({ kind: 'list' });
      if (got.open || got.expanded !== 'false') bad.push({ kind: 'list', value: `${want.name}: the app's disclosure is not a closed one at first` });
      if (got.label !== want.label) bad.push({ kind: 'list label', value: `${want.name}: "${got.label}" in the app, "${want.label}" in the plain page` });
      if (got.rows.length !== want.rows.length) { bad.push({ kind: 'list size', value: `${want.name}: ${got.rows.length} rows in the app, ${want.rows.length} in the plain page` }); continue; }
      const keep = want.name === 'clubs-table' ? [0, 1, 2] : null;
      want.rows.forEach((w, i) => {
        const g = got.rows[i];
        const cells = keep ? [w.cells[0], w.cells[1], w.cells[2]] : w.cells;
        const same = cells.length === g.cells.length && cells.every((c, n) => c === g.cells[n]) && w.few === g.few;
        // The plain page links the name and the club; the app links the same pages (the app adds a role to a player's address).
        const links = keep ? true : w.links.slice(0, 2).every((l, n) => (g.links[n] ?? '').replace(/\?.*$/, '') === l);
        if (!same || !links) bad.push({ kind: 'list row', value: `${want.name} row ${i + 1}: app ${JSON.stringify(g.cells)}${g.few ? ' (few matches)' : ''}, plain page ${JSON.stringify(cells)}${w.few ? ' (few matches)' : ''}` });
      });
    }
    results.push({ ...item, total: facts.length, bad, kinds: facts.map(f => f.kind) });
    if (bad.length) console.log(`FAIL  ${item.path}${item.width ? ' on a phone' : ''}: ${bad.length} of ${facts.length} facts are not in the app: ${bad.slice(0, 6).map(f => `${f.kind} "${f.label ? f.label + ': ' : ''}${f.value}"${f.name ? ` (${f.name})` : ''}`).join('; ')}`);
    else console.log(`pass  ${item.path}${item.width ? ' on a phone' : ''} (${facts.length} facts)`);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
chrome.close();
server.close();

const total = results.reduce((n, r) => n + r.total, 0);
const bad = results.reduce((n, r) => n + r.bad.length, 0);
console.log(`\n${results.length} pages compared (${results.filter(r => r.path.startsWith('/es')).length} Spanish); ${total} facts; ${bad} do not appear in the app.`);
if (results.length < 80 && !process.env.ONLY) { console.log('FAIL  fewer than 80 pages were compared'); process.exit(1); }
for (const kind of ['championsLeague', 'tougher']) if (!process.env.ONLY && !results.some(r => r.kinds.includes(kind))) { console.log(`FAIL  no page had a "${kind}" line to compare`); process.exit(1); }
if (bad) process.exit(1);
console.log('The plain pages state what the app states.');
