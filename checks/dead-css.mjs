// Dead-CSS gate: every selector in the site's own CSS must match an element in at least one page state.
// Checked sheets: /css/*.css and inline <style> on hub and reading pages. Artifact pages are loaded too,
// because they use shared rules such as .guide-bar, but their own inline styles are not checked.
// States: initial load, every project tab, the build layer open, every <details> open, the copy-email
// success state and its address fallback (clipboard refused); at 1366 and 390 px.
// Interaction states (:hover, :focus…), pseudo-elements and [aria-…] conditions are stripped before matching;
// rules inside @media (prefers-reduced-motion), @media (scripting) and @keyframes / @font-face are skipped.
// The scripting block styles the page before the hub's module runs, a state no snapshot here can see;
// behaviour.mjs covers it (the slow-script and placeholder cases).
import { withPage } from './lib/browser.mjs';
import { BASE, selected } from './pages.mjs';

// Desktop with motion allowed (the dot field exists only then), phone with reduced motion.
const WIDTHS = [1366, 390];

// Runs in the page: returns the keys of checked selectors that match something right now.
function matchedNow(checkInline) {
  const STATE = /::?(before|after|marker|placeholder|selection|backdrop|first-line|first-letter|file-selector-button|-webkit-[\w-]+)|:(hover|focus-visible|focus-within|focus|active|visited|target|checked|disabled|enabled|empty|placeholder-shown)\b|\[aria-[^\]]*\]/g;
  const splitTop = (text) => {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i += 1) {
      if ('(['.includes(text[i])) depth += 1;
      else if (')]'.includes(text[i])) depth -= 1;
      else if (text[i] === ',' && depth === 0) {
        parts.push(text.slice(start, i));
        start = i + 1;
      }
    }
    parts.push(text.slice(start));
    return parts.map((part) => part.trim()).filter(Boolean);
  };
  const results = { all: [], matched: [] };
  const walk = (rules, sheet) => {
    for (const rule of rules) {
      if (rule instanceof CSSMediaRule && /prefers-reduced-motion|scripting/.test(rule.conditionText)) continue;
      if (rule instanceof CSSStyleRule) {
        for (const selector of splitTop(rule.selectorText)) {
          const key = `${sheet} | ${selector}`;
          results.all.push(key);
          const bare = selector.replace(STATE, '').replace(/:is\(\s*\)|:where\(\s*\)/g, '').trim();
          let hit = true;
          if (bare && !/^[>+~\s]*$/.test(bare)) {
            try {
              hit = Boolean(document.querySelector(bare.replace(/[>+~]\s*$/, '').trim() || '*'));
            } catch {
              hit = false;
            }
          }
          if (hit) results.matched.push(key);
        }
      }
      if (rule.cssRules && !(rule instanceof CSSKeyframesRule)) walk(rule.cssRules, sheet);
    }
  };
  for (const sheet of document.styleSheets) {
    const url = sheet.href ? new URL(sheet.href) : null;
    if (url && url.origin === location.origin && url.pathname.startsWith('/css/')) walk(sheet.cssRules, url.pathname);
    else if (!url && checkInline && sheet.ownerNode?.tagName === 'STYLE') walk(sheet.cssRules, `${location.pathname} <style>`);
  }
  return results;
}

async function statesOf(page, checkInline) {
  const snapshots = [await page.evaluate(matchedNow, checkInline)];
  const snap = async () => snapshots.push(await page.evaluate(matchedNow, checkInline));
  for (const tab of await page.locator('[role="tab"]').all()) {
    await tab.click();
    await snap();
  }
  const toggle = page.locator('.build-toggle:visible').first();
  if (await toggle.count()) {
    await toggle.click();
    await snap();
    for (const tab of await page.locator('[role="tab"]').all()) {
      await tab.click();
      await snap();
    }
  }
  if (await page.locator('details').count()) {
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
    await snap();
  }
  if (await page.locator('button#copy-email:visible').count()) {
    // Copied: the button's success state.
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.click('#copy-email');
    await page.waitForSelector('#copy-email[data-state="copied"]');
    await snap();
    // Last, because it replaces the button: the clipboard refused, so the address shows in its place.
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
    await page.click('#copy-email');
    await page.waitForSelector('a#copy-email');
    await snap();
  }
  return snapshots;
}

const all = new Set();
const matched = new Set();
for (const { path, kind } of selected()) {
  for (const width of WIDTHS) {
    const { result } = await withPage(async (page) => {
      const response = await page.goto(BASE + path, { waitUntil: 'load' });
      if (!response.ok()) return null;
      return statesOf(page, kind !== 'artifact');
    }, { width, reducedMotion: width === 390 });
    if (!result) {
      console.log(`skip ${path}: page missing (the links gate reports it)`);
      break;
    }
    for (const snapshot of result) {
      snapshot.all.forEach((key) => all.add(key));
      snapshot.matched.forEach((key) => matched.add(key));
    }
  }
}

const dead = [...all].filter((key) => !matched.has(key)).sort();
for (const key of dead) console.log(`dead ${key}`);
console.log(dead.length ? `dead-css: ${dead.length} unused selector(s)` : `dead-css: no unused selectors (${all.size} checked)`);
process.exitCode = dead.length ? 1 : 0;
