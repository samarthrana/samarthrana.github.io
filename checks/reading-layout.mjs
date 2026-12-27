// Layout gate for reading pages (case studies, PRD, how-i-check), at every width the hub is held to.
// Fails on: sideways page scroll, anything drawn past the viewport edges, an element whose content spills its box, the contents rail overlapping
// the article, a heading wider than its column, a two-column decision table that has to scroll. Every <details> is opened first so appendices are measured.
import { withPage } from './lib/browser.mjs';
import { BASE, selected } from './pages.mjs';

export const SIZES = [
  ...[1920, 1680, 1536, 1440, 1366, 1280, 1180, 1100, 1024, 1000, 820, 768, 430, 421, 414, 390, 375, 360, 320]
    .map((width) => ({ width, height: 900 })),
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
];

/** Runs in the page; returns a list of problems (empty = clean). */
export function readingProblems() {
  const problems = new Set();
  const label = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (el.classList.length ? `.${[...el.classList].join('.')}` : '');
  if (document.documentElement.scrollWidth > innerWidth + 1) problems.add('page scrolls sideways');
  // html and body clip overflow-x (base.css), so also catch anything drawn past the viewport edges.
  // Children of their own horizontal scroller (e.g. .table-scroll) are measured by that scroller instead.
  const inScroller = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflowX !== 'visible') return true;
    }
    return false;
  };
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg') || inScroller(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right > innerWidth + 1 || r.left < -1) problems.add(`outside the viewport: ${label(el)}`);
  }
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.overflowX !== 'visible' || el.closest('svg')) continue;
    if (el.clientWidth > 0 && el.scrollWidth - el.clientWidth > 1) problems.add(`spills: ${label(el)}`);
  }
  // A two-column decision table (easy path, what I chose) must fit the screen; only wider tables may scroll.
  for (const table of document.querySelectorAll('.decisions')) {
    if (table.rows[0]?.cells.length <= 2 && table.scrollWidth > table.parentElement.clientWidth + 1) problems.add(`two-column table scrolls sideways: ${label(table.parentElement)}`);
  }
  const toc = document.querySelector('.toc');
  const article = document.querySelector('.reading article');
  if (toc && article) {
    const a = toc.getBoundingClientRect();
    const b = article.getBoundingClientRect();
    if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) problems.add('contents rail overlaps the article');
  }
  for (const heading of document.querySelectorAll('h1, h2, h3')) {
    const column = heading.parentElement.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(heading);
    const text = range.getBoundingClientRect();
    if (text.right > column.right + 1 || text.left < column.left - 1) problems.add(`heading wider than its column: ${heading.textContent.trim().slice(0, 40)}`);
  }
  return [...problems];
}

async function main() {
  let failures = 0;
  for (const { path, kind } of selected()) {
    if (kind !== 'reading') continue;
    for (const { width, height } of SIZES) {
      const { result, errors } = await withPage(async (page) => {
        const response = await page.goto(BASE + path, { waitUntil: 'load' });
        if (!response.ok()) return [`page missing (${response.status()})`];
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
        return page.evaluate(readingProblems);
      }, { width, height, reducedMotion: true });
      const problems = [...result, ...errors.map((error) => `console: ${error}`)];
      if (problems.length) {
        console.log(`FAIL ${path} @ ${width}×${height}`);
        for (const problem of problems) console.log(`     ${problem}`);
      }
      failures += problems.length;
    }
    console.log(`done ${path}`);
  }
  console.log(failures ? `reading-layout: ${failures} problem(s)` : 'reading-layout: all pass');
  process.exitCode = failures ? 1 : 0;
}

// Run only when executed directly, so readingProblems can be imported by other checks.
if (process.argv[1]?.endsWith('reading-layout.mjs')) await main();
