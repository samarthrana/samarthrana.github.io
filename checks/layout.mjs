// Layout gate for the hub, at every width the reading pages are held to (plus tablet portrait and landscape).
// Every project is shown by clicking its real tab, with the build layer closed and open (the real toggle),
// with the skill tags as shipped (hidden) and unhidden (to prove they would fit), then with the
// clipboard refused (the email address replaces the Copy email button). Reduced motion is on.
// Fails on: sideways page scroll, an element whose content spills its box, tab text past its padding or
// wrapping, a tab outside the card (desktop, where the strip does not scroll), a headline line wrapping or
// wider than its column, a project control or tag wrapping or outside the card, the header name or role
// truncated or wrapped, header items outside the bar, overlapping or on two rows, a jump (#projects, #<project>)
// landing under the sticky bar or, where the page could scroll further, more than 48 px below it, a console error.
// Laptop test: at the page area real laptops leave after the browser bars and taskbar (SCREENS), for every project
// with the build layer closed: the actions row is inside the first screen (pinned to its bottom when the card is
// taller), every wide visual shows at least 95% of its picture, the phone screen at least 60%, and at least
// 150 px of the visual is seen above the actions row without scrolling.
// `node layout.mjs [--block-fonts] [width ...]`: --block-fonts loads the page without its web fonts.
import { withPage } from './lib/browser.mjs';
import { BASE } from './pages.mjs';
import { SIZES } from './reading-layout.mjs';

// The reading sizes plus two at the narrow end of the desktop grid (1181 and 1200 px), where the intro column is
// at its thinnest (281–300 px).
const HUB_SIZES = [...SIZES, { width: 1181, height: 900 }, { width: 1200, height: 900 }];

// Page area (innerWidth × innerHeight), not screen size: a screen loses about 135 px to the taskbar and the browser's
// tab strip and address bar. 1280×580 is a 1920×1080 screen at 150% scaling (Samarth's laptop), 1366×630 a
// 1366×768 laptop, 1280×665 a 1280×800 one, 1536×730 a 1920×1080 screen at 125%, 1440×790 a 1440×900 Mac,
// 1920×945 a 1920×1080 screen at 100%; 1440×900 and 1920×1080 are those screens in full-screen mode.
export const SCREENS = [
  { width: 1280, height: 580 },
  { width: 1366, height: 630 },
  { width: 1280, height: 665 },
  { width: 1536, height: 730 },
  { width: 1440, height: 790 },
  { width: 1920, height: 945 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

export const MIN_SHOWN = { wide: 0.95, phone: 0.6 };
export const MIN_SEEN_PX = 150;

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

  // base.css clips sideways overflow on html and body, so scrollWidth alone can't see it: measure every box.
  if (document.documentElement.scrollWidth > innerWidth + 1) problems.add('page scrolls sideways');
  const screen = document.documentElement.clientWidth;
  const scrolls = (el) => ['auto', 'scroll'].includes(getComputedStyle(el).overflowX);
  for (const el of document.querySelectorAll('body *')) {
    if (el.tagName === 'CANVAS' || (el.closest('svg') && el.closest('svg') !== el)) continue;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    // Inside a sideways scroller (the tab strip) a box may sit out of view; the scroller itself is measured.
    let scroller = el.parentElement;
    while (scroller && scroller !== document.body && !scrolls(scroller)) scroller = scroller.parentElement;
    if (scroller && scroller !== document.body) continue;
    if (box.right > screen + 1 || box.left < -1) problems.add(`off the screen sideways: ${label(el)}`);
  }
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
  // The role shows at every width; it may wrap onto a row of its own, never be cut.
  const role = bar.querySelector('.bar__role');
  if (!role.checkVisibility()) problems.add('header role hidden');
  else if (clipped(role, bar)) problems.add('header role truncated');
  // The address that replaces Copy email (clipboard refused) shows in full, on one line.
  const address = bar.querySelector('a#copy-email');
  if (address && (clipped(address, bar) || lines(address) > 1)) problems.add('header email address truncated or wrapped');
  const actions = [...bar.querySelector('.bar__actions').children].filter((el) => el.checkVisibility());
  const items = [name, role, ...actions].filter((el) => el.checkVisibility());
  const boxes = items.map((el) => (el.matches('.bar__name, .bar__role, a#copy-email') ? textBox(el) : el.getBoundingClientRect()));
  boxes.forEach((box, i) => {
    if (box.right > inner.right + 1 || box.left < inner.left - 1) problems.add(`header item outside the bar: ${label(items[i])}`);
  });
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) {
        problems.add(`header items overlap: ${label(items[i])} and ${label(items[j])}`);
      }
    }
  }
  // The name and the buttons share one row; only the role and the address may take rows of their own.
  const row = [name, ...actions.filter((el) => el !== address)].map((el) => el.getBoundingClientRect());
  if (row.some((box) => box.top >= row[0].bottom || box.bottom <= row[0].top)) problems.add('header name and buttons on two rows');
  for (const action of actions) if (lines(action) > 1) problems.add(`header button wraps: ${label(action)}`);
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
  // Copied: the button shows its success state for 1.8 s.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.click('#copy-email');
  await page.waitForSelector('#copy-email[data-state="copied"]');
  await check('email copied');
  // The clipboard refused: the address replaces the button and must fit the bar too.
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  await page.click('#copy-email');
  await page.waitForSelector('a#copy-email');
  await check('email address shown');
  return [...found].map(([problem, state]) => `${problem}  [${state}]`);
}

/**
 * Loads each jump link afresh (the skip link's target and every project): the target must land below the sticky bar,
 * and near it (within 48 px) unless the page is already scrolled as far as it goes (the desktop card fits the first
 * screen), so a link that did not scroll at all cannot pass.
 */
export async function jumpProblems(page) {
  const problems = [];
  const ids = await page.locator('section.project').evaluateAll((els) => els.map((el) => el.id));
  for (const id of ['projects', ...ids]) {
    await page.goto('about:blank'); // otherwise the next URL is only a hash change, not a load
    await page.goto(`${BASE}/#${id}`, { waitUntil: 'load' });
    await settle(page);
    const { top, bar, end } = await page.evaluate((target) => ({
      top: document.getElementById(target).getBoundingClientRect().top,
      bar: document.querySelector('.bar').getBoundingClientRect().bottom,
      end: scrollY >= document.documentElement.scrollHeight - innerHeight - 1,
    }), id);
    if (top < bar - 1) problems.push(`jump to #${id} lands under the bar: target top ${Math.round(top)} px, bar bottom ${Math.round(bar)} px`);
    else if (top > bar + 48 && !end) problems.push(`jump to #${id} stops short: target top ${Math.round(top)} px, more than 48 px below the bar (${Math.round(bar)} px)`);
  }
  return problems;
}

/** The laptop test: per project (build closed), where the actions row sits, how much of each visual's picture its
    box shows, and how much of the visual is seen above the actions row at the top of the page. */
export async function heightMeasures(page, { tags = false } = {}) {
  await page.evaluate((show) => document.querySelectorAll('.project__tags').forEach((list) => { list.hidden = !show; }), tags);
  const measures = [];
  for (const tab of await page.locator('[role="tab"]').all()) {
    await tab.click();
    await settle(page);
    measures.push(await page.evaluate(() => {
      scrollTo(0, 0);
      const project = document.querySelector('.project:not([hidden])');
      // Nothing may be met by hiding: the visual and the fork have to be drawn.
      const shown = (el) => (el?.checkVisibility() ? Math.round(el.getBoundingClientRect().height) : 0);
      const actions = project.querySelector('.project__actions').getBoundingClientRect();
      const figure = project.querySelector('.project__visual').getBoundingClientRect();
      // Share of the picture the box shows: box height over the height the picture would need at the box's width
      // (from the width and height attributes, so a lazy image that has not loaded still counts).
      const media = [...project.querySelectorAll('.project__visual > img, .project__visual > video')].map((el) => {
        const box = el.getBoundingClientRect();
        const [w, h] = ['width', 'height'].map((name) => Number(el.getAttribute(name)));
        const need = box.width * h / w;
        return { kind: h > w ? 'phone' : 'wide', share: need ? box.height / need : 0 };
      });
      return {
        id: project.id,
        top: Math.floor(actions.top),
        bottom: Math.ceil(actions.bottom),
        height: innerHeight,
        seen: Math.round(Math.min(actions.top, figure.bottom) - figure.top),
        media,
        visual: shown(project.querySelector('.project__visual')),
        fork: shown(project.querySelector('.fork')),
      };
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

  for (const { width, height } of pick(HUB_SIZES)) {
    const { result, errors } = await withPage(async (page) => {
      await open(page);
      page.setDefaultTimeout(5000);
      // A control the reader cannot reach (pushed off screen, covered) is a layout failure too.
      return layoutProblems(page)
        .then(async (problems) => [...problems, ...await jumpProblems(page)])
        .catch((error) => [`could not drive the page: ${error.message.split('\n')[0]}`]);
    }, { width, height, reducedMotion: true, blockFonts });
    report(`/ @ ${width}×${height}`, [...result, ...consoleProblems(errors)]);
  }

  for (const size of pick(SCREENS)) {
    for (const tags of [false, true]) {
      const { result, errors } = await withPage(async (page) => {
        await open(page);
        return heightMeasures(page, { tags });
      }, { ...size, reducedMotion: true, blockFonts });
      const pct = (share) => `${Math.round(share * 100)}%`;
      const line = result.map(({ id, seen, media }) => `${id} seen ${seen}px${media.map(({ share }) => ` shows ${pct(share)}`).join('')}`).join(' · ');
      const problems = [];
      const when = tags ? ' (tags shown)' : '';
      for (const { id, top, bottom, height, seen, media, visual, fork } of result) {
        if (bottom > height || top < 0) problems.push(`laptop: ${id} actions at ${top}–${bottom} px, outside the ${height} px screen${when}`);
        if (!visual || !fork) problems.push(`laptop: ${id} has its visual or fork hidden`);
        if (seen < MIN_SEEN_PX) problems.push(`laptop: only ${seen} px of ${id}'s visual is seen above the actions, under ${MIN_SEEN_PX} px${when}`);
        for (const { kind, share } of media) {
          if (share < MIN_SHOWN[kind]) problems.push(`laptop: ${id}'s ${kind} visual shows ${pct(share)} of its picture, under ${pct(MIN_SHOWN[kind])}${when}`);
        }
      }
      report(`laptop @ ${size.width}×${size.height}${tags ? ', tags shown' : ''}: ${line}`, [...problems, ...consoleProblems(errors)]);
    }
  }

  console.log(failures ? `layout: ${failures} problem(s)` : 'layout: all pass');
  process.exitCode = failures ? 1 : 0;
}

// Run only when executed directly, so the checks can be imported by other gates.
if (/(^|[\\/])layout\.mjs$/.test(process.argv[1] ?? '')) await main();
