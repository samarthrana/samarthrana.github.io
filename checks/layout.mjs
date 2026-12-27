// Layout gate for the hub, at every width the reading pages are held to (plus tablet portrait and landscape).
// Every project is shown by clicking its real tab, with the build layer closed and open (the real toggle),
// with the skill tags as shipped (hidden) and unhidden (to prove they would fit), then with the
// clipboard refused (the email address replaces the Copy email button). Reduced motion is on.
// Fails on: sideways page scroll, an element whose content spills its box, tab text past its padding or
// wrapping, a tab outside the card (desktop, where the strip does not scroll), a headline line wrapping or
// wider than its column, a project control or tag wrapping or outside the card, the header name or role
// truncated or wrapped, header items outside the bar, overlapping or on two rows, a console error.
// Height test (the one-screen rule): at 1280×800, 1440×900 and 1920×1080, for every project with the build
// layer closed, the bottom of .project__actions is inside the first screen.
// `node layout.mjs [--block-fonts] [width ...]`: --block-fonts loads the page without its web fonts.
import { withPage } from './lib/browser.mjs';
import { BASE } from './pages.mjs';
import { SIZES } from './reading-layout.mjs';

export const SCREENS = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

/** Runs in the page: problems with the hub as it is drawn right now (empty = clean). */
export function hubProblems() {
  const problems = new Set();
  const label = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (el.classList.length ? `.${[...el.classList].join('.')}` : '');
  const textBox = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  };
  // Rendered lines, counted from text nodes only, so an inline icon never counts as a second line.
  const lines = (el) => {
    const tops = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.textContent.trim() || !node.parentElement.checkVisibility()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width > 1) tops.push(rect.top);
    }
    tops.sort((a, b) => a - b);
    let count = 0;
    let last = -Infinity;
    for (const top of tops) {
      if (top - last > 4) {
        count += 1;
        last = top;
      }
    }
    return count;
  };
  // Text cut off by an ancestor (up to `stop`) that hides its overflow, or by its own ellipsis.
  const clipped = (el, stop) => {
    const text = textBox(el);
    for (let box = el; box && box !== stop.parentElement; box = box.parentElement) {
      if (getComputedStyle(box).overflowX === 'visible') continue;
      const rect = box.getBoundingClientRect();
      if (text.right > rect.right + 1 || text.left < rect.left - 1) return true;
    }
    return false;
  };
  const visible = (selector) => [...document.querySelectorAll(selector)].filter((el) => el.checkVisibility());

  if (document.documentElement.scrollWidth > innerWidth + 1) problems.add('page scrolls sideways');
  for (const el of document.querySelectorAll('body *')) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.overflowX !== 'visible' || el.tagName === 'CANVAS' || el.closest('svg')) continue;
    if (el.clientWidth > 0 && el.scrollWidth - el.clientWidth > 1) problems.add(`spills: ${label(el)}`);
  }

  const card = document.querySelector('.viewer').getBoundingClientRect();
  const tablist = document.querySelector('.viewer__tabs');
  const strip = ['auto', 'scroll'].includes(getComputedStyle(tablist).overflowX);
  for (const tab of tablist.querySelectorAll('[role="tab"]')) {
    const box = tab.getBoundingClientRect();
    const style = getComputedStyle(tab);
    for (const part of tab.querySelectorAll('.tab__label, .tab__metric')) {
      const text = textBox(part);
      if (text.right > box.right - parseFloat(style.paddingRight) + 1 || text.left < box.left + parseFloat(style.paddingLeft) - 1) {
        problems.add(`tab text past its padding: ${part.textContent}`);
      }
      if (lines(part) > 1) problems.add(`tab text wraps: ${part.textContent}`);
    }
    if (!strip && (box.right > card.right - 1 || box.left < card.left + 1)) problems.add(`tab outside the card: ${tab.id}`);
  }

  const headline = document.querySelector('.headline');
  const column = headline.parentElement.getBoundingClientRect();
  for (const line of headline.querySelectorAll('.headline__line')) {
    const text = textBox(line);
    if (lines(line) > 1) problems.add(`headline wraps: ${line.textContent}`);
    if (text.right > column.right + 1 || text.left < column.left - 1) problems.add(`headline wider than its column: ${line.textContent}`);
  }

  for (const control of visible('.project__actions > *')) {
    const name = control.textContent.trim();
    if (lines(control) > 1) problems.add(`control wraps: ${name}`);
    const box = control.getBoundingClientRect();
    if (box.right > card.right - 1 || box.left < card.left + 1) problems.add(`control outside the card: ${name}`);
  }
  for (const tag of visible('.project__tags li')) {
    if (lines(tag) > 1) problems.add(`tag wraps: ${tag.textContent}`);
    const box = tag.getBoundingClientRect();
    if (box.right > card.right - 1) problems.add(`tag outside the card: ${tag.textContent}`);
  }

  const bar = document.querySelector('.bar');
  const barBox = bar.getBoundingClientRect();
  const barStyle = getComputedStyle(bar);
  const inner = { left: barBox.left + parseFloat(barStyle.paddingLeft), right: barBox.right - parseFloat(barStyle.paddingRight) };
  const name = bar.querySelector('.bar__name');
  if (clipped(name, bar) || lines(name) > 1) problems.add('header name truncated or wrapped');
  const role = bar.querySelector('.bar__role');
  if (role.checkVisibility() && (clipped(role, bar) || lines(role) > 1)) problems.add('header role truncated or wrapped');
  const items = [name, role, ...bar.querySelector('.bar__actions').children].filter((el) => el.checkVisibility());
  const boxes = items.map((el) => (el.matches('.bar__name, .bar__role') ? textBox(el) : el.getBoundingClientRect()));
  boxes.forEach((box, i) => {
    if (box.right > inner.right + 1 || box.left < inner.left - 1) problems.add(`header item outside the bar: ${label(items[i])}`);
  });
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const [a, b] = [boxes[i], boxes[j]];
      const sameRow = a.top < b.bottom && b.top < a.bottom;
      if (!sameRow) problems.add('header items on two rows');
      else if (a.left < b.right - 1 && b.left < a.right - 1) problems.add(`header items overlap: ${label(items[i])} and ${label(items[j])}`);
    }
  }
  for (const action of items.slice(2)) if (action.checkVisibility() && lines(action) > 1) problems.add(`header button wraps: ${label(action)}`);
  return [...problems];
}

const settle = (page) => page.evaluate(() => Promise.all([
  document.fonts.ready,
  ...[...document.images].filter((img) => img.checkVisibility()).map((img) => img.decode().catch(() => {})),
]));

/** Drives the hub through every state by its real controls; resolves to the problems found, each with its state. */
export async function layoutProblems(page) {
  const found = new Map();
  const check = async (state) => {
    await settle(page);
    for (const problem of await page.evaluate(hubProblems)) if (!found.has(problem)) found.set(problem, state);
  };
  const tabs = await page.locator('[role="tab"]').all();
  for (const tags of [false, true]) {
    await page.evaluate((show) => document.querySelectorAll('.project__tags').forEach((list) => { list.hidden = !show; }), tags);
    for (const build of [false, true]) {
      for (const tab of tabs) {
        await tab.click();
        const toggle = page.locator('.project:not([hidden]) .build-toggle');
        if ((await toggle.getAttribute('aria-expanded')) !== String(build)) await toggle.click();
        await check(`${await tab.getAttribute('aria-controls')}, build ${build ? 'open' : 'closed'}${tags ? ', tags shown' : ''}`);
      }
    }
  }
  await page.evaluate(() => document.querySelectorAll('.project__tags').forEach((list) => { list.hidden = true; }));
  // The clipboard refused: the address replaces the button and must fit the bar too.
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  await page.click('#copy-email');
  await page.waitForSelector('a#copy-email');
  await check('email address shown');
  return [...found].map(([problem, state]) => `${problem}  [${state}]`);
}

/** The one-screen rule: per project (build closed), where .project__actions ends against the viewport height. */
export async function heightMeasures(page, { tags = false } = {}) {
  await page.evaluate((show) => document.querySelectorAll('.project__tags').forEach((list) => { list.hidden = !show; }), tags);
  const measures = [];
  for (const tab of await page.locator('[role="tab"]').all()) {
    await tab.click();
    await settle(page);
    measures.push(await page.evaluate(() => {
      scrollTo(0, 0);
      const project = document.querySelector('.project:not([hidden])');
      return { id: project.id, bottom: Math.ceil(project.querySelector('.project__actions').getBoundingClientRect().bottom), height: innerHeight };
    }));
  }
  return measures;
}

async function main() {
  const args = process.argv.slice(2);
  const blockFonts = args.includes('--block-fonts');
  const widths = args.filter((arg) => /^\d+$/.test(arg)).map(Number);
  const pick = (sizes) => (widths.length ? sizes.filter(({ width }) => widths.includes(width)) : sizes);
  let failures = 0;
  // With --block-fonts the font requests fail on purpose; anything else still counts.
  const consoleProblems = (errors) => errors
    .filter((error) => !(blockFonts && /ERR_FAILED https:\/\/fonts\.(googleapis|gstatic)\.com/.test(error)))
    .map((error) => `console: ${error}`);
  const report = (name, problems) => {
    if (problems.length) {
      console.log(`FAIL ${name}`);
      for (const problem of problems) console.log(`     ${problem}`);
    } else console.log(`ok   ${name}`);
    failures += problems.length;
  };
  const open = async (page) => {
    const response = await page.goto(`${BASE}/`, { waitUntil: 'load' });
    if (!response.ok()) throw new Error(`hub returns ${response.status()}`);
    await settle(page);
  };

  for (const { width, height } of pick(SIZES)) {
    const { result, errors } = await withPage(async (page) => {
      await open(page);
      page.setDefaultTimeout(5000);
      // A control the reader cannot reach (pushed off screen, covered) is a layout failure too.
      return layoutProblems(page).catch((error) => [`could not drive the page: ${error.message.split('\n')[0]}`]);
    }, { width, height, reducedMotion: true, blockFonts });
    report(`/ @ ${width}×${height}`, [...result, ...consoleProblems(errors)]);
  }

  for (const size of pick(SCREENS)) {
    for (const tags of [false, true]) {
      const { result, errors } = await withPage(async (page) => {
        await open(page);
        return heightMeasures(page, { tags });
      }, { ...size, reducedMotion: true, blockFonts });
      const line = result.map(({ id, bottom }) => `${id} ${bottom}`).join(' · ');
      const over = result.filter(({ bottom, height }) => bottom > height).map(({ id, bottom, height }) => `one screen: ${id} actions end at ${bottom} px, below the ${height} px screen${tags ? ' (tags shown)' : ''}`);
      report(`height @ ${size.width}×${size.height}${tags ? ', tags shown' : ''}: ${line}`, [...over, ...consoleProblems(errors)]);
    }
  }

  console.log(failures ? `layout: ${failures} problem(s)` : 'layout: all pass');
  process.exitCode = failures ? 1 : 0;
}

// Run only when executed directly, so the checks can be imported by other gates.
if (/(^|[\\/])layout\.mjs$/.test(process.argv[1] ?? '')) await main();
