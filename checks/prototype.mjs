// The archived scholarship-portal prototype (samavesh-prototype/). Fails on: internal team notes, requirement IDs or build notes
// anywhere in the source (comments ship to View Source), an emoji in the source or in CSS generated
// content, a WhatsApp link, a missing or covered guide bar, sideways scroll, a deep link that lands on the sign-in
// card or the wrong screen, a screen left invisible by reduced motion, the app's bottom nav on the
// sign-in page, or a console error.
// Client and partner organisation names are not listed here: that term list must not be public
// (see README.md), so tools/check_portfolio_claims.py in the private repo owns it.
import { withPage } from './lib/browser.mjs';
import { BASE } from './pages.mjs';

const ROOT = '/samavesh-prototype/';
const BACK = 'https://samarthrana.github.io/#portal';
const DEEP = `${ROOT}?role=admin&screen=a-home`;
const INTERNAL = [
  /\bbench\b/i,
  /BUILD_STATUS|design doc|docs\/(source|superpowers)|wireframe\/img|img\/frappe/i,
  /\bclient(?:['’]s)?\b(?![-.:])/i,
  /\bRBAC\b|\bBRD\b|\bMoM\b|\bOI-\d|\bmForm\b/,
  /\b(Point|Task|ID|Module) \d/,
  /user decision|watch-item|redacted/i,
  // Requirement IDs: BR-01, FR-MENT-012, ONB-08. Camp IDs such as SIR-02/09/26 are demo data.
  /\b(?:BR|FR|OI)(?:-[A-Z]+)*-?\d+\b/,
  /\b(?:BR(?:-[A-Z]+)?|OI|FR|[A-Z]{3,4})-\d{2}\b(?![/-])/,
  // Build notes. The page is a demo, so it has no need for "production" or "wireframe" at all,
  // which also catches "Production: POST to …" and "production renders …".
  /\bin production\b/i,
  /\bproduction\b/i,
  /wireframe/i,
  /\/api\/method|\bponytail\b|\bstub\b/i,
  // Developer notes on screen: a backend field name, "mock here".
  /\btrack_changes\b|\bmock here\b/i,
  // Script-built links never reach the DOM check below until their screen is opened.
  /wa\.me|whatsapp\.com/i,
];
const EMOJI = /\p{Extended_Pictographic}|\\(?:2[67][0-9A-Fa-f]{2}|1F[0-9A-Fa-f]{3})|&#x?(?:2[67][0-9A-Fa-f]{2}|1[0-9]{5});/u;

const problems = [];

for (const file of ['index.html', 'workflow.html']) {
  const response = await fetch(BASE + ROOT + file);
  if (!response.ok) {
    problems.push(`${file}: returns ${response.status}`);
    continue;
  }
  (await response.text()).split('\n').forEach((line, i) => {
    for (const pattern of [...INTERNAL, EMOJI]) {
      const match = line.match(pattern);
      if (match) problems.push(`${file}:${i + 1}: "${match[0]}" in ${line.slice(Math.max(0, match.index - 40), match.index + 60).trim()}`);
    }
  });
}

/** The guide bar is there, links back to the hub, and nothing is painted over it. */
async function guideBar(page, label) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  const back = page.locator(`#guide.guide-bar a[href="${BACK}"]`);
  if (!(await back.count())) return problems.push(`${label}: no guide bar with a link to ${BACK}`);
  const onTop = await back.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  });
  if (!onTop) problems.push(`${label}: the guide bar back link is covered`);
  return null;
}

async function noSideways(page, label) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 0) problems.push(`${label}: ${over}px sideways scroll`);
}

async function rendered(page, label) {
  const found = await page.evaluate(() => ({
    faded: [...document.querySelectorAll('.screen.active .stagger > *')]
      .filter((el) => el.checkVisibility() && getComputedStyle(el).opacity === '0').length,
    pseudo: [...document.querySelectorAll('*')]
      .flatMap((el) => ['::before', '::after'].map((p) => getComputedStyle(el, p).content))
      .filter((content) => /\p{Extended_Pictographic}/u.test(content)),
    whatsapp: document.querySelectorAll('a[href*="wa.me"], a[href*="whatsapp"]').length,
  }));
  for (const content of new Set(found.pseudo)) problems.push(`${label}: emoji in generated content ${content}`);
  if (found.faded) problems.push(`${label}: ${found.faded} block(s) stuck at opacity 0 under reduced motion`);
  if (found.whatsapp) problems.push(`${label}: ${found.whatsapp} WhatsApp link(s)`);
}

for (const width of [1366, 390]) {
  const { errors } = await withPage(async (page) => {
    // Sign-in page, the admin deep link, the workflow map, then every screen the map links to.
    await page.goto(BASE + ROOT, { waitUntil: 'load' });
    await guideBar(page, `sign-in @ ${width}`);
    await rendered(page, `sign-in @ ${width}`);
    if (await page.locator('.botnav:visible').count()) problems.push(`sign-in @ ${width}: the app's bottom nav shows`);

    await page.goto(BASE + DEEP, { waitUntil: 'load' });
    if (await page.locator('#loginCardSignin').isVisible()) problems.push(`${DEEP} @ ${width}: lands on the sign-in card`);
    if (!(await page.locator('#a-home').isVisible())) problems.push(`${DEEP} @ ${width}: #a-home is not visible`);
    await guideBar(page, `${DEEP} @ ${width}`);
    await noSideways(page, `${DEEP} @ ${width}`);

    await page.goto(BASE + `${ROOT}workflow.html`, { waitUntil: 'load' });
    await guideBar(page, `workflow @ ${width}`);
    await rendered(page, `workflow @ ${width}`);
    await noSideways(page, `workflow @ ${width}`);
    // Every "open this screen" link in the workflow map must reach that screen, not the sign-in card.
    const screens = await page.locator('a.wf-screen').evaluateAll((els) => [...new Set(els.map((el) => el.href))]);
    if (!screens.length) problems.push('workflow: no screen links');
    for (const url of screens) {
      await page.goto(url, { waitUntil: 'load' });
      const screen = new URL(url).searchParams.get('screen');
      const label = `${screen} @ ${width}`;
      if (await page.locator('#loginCardSignin').isVisible()) problems.push(`${label}: lands on the sign-in card`);
      if (!(await page.locator(`#${screen}`).isVisible())) problems.push(`${label}: screen is not visible`);
      await rendered(page, label);
      await noSideways(page, label);
    }
  }, { width, reducedMotion: true });
  problems.push(...errors.map((error) => `console error @ ${width}: ${error}`));
}

console.log(problems.length ? 'FAIL samavesh-prototype' : 'ok   samavesh-prototype');
for (const problem of problems) console.log(`     ${problem}`);
console.log(problems.length ? `prototype: ${problems.length} problem(s)` : 'prototype: all pass');
process.exitCode = problems.length ? 1 : 0;
