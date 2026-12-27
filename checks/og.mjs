// Renders the 1200×627 link-preview card for every page in PAGES.
// The text comes from the page itself (kicker + h1; the hub uses its two headline lines) and the output file
// from the page's own og:image URL, so a card can never disagree with its page. Run with the server up.
import { writeFile } from 'node:fs/promises';
import { withPage } from './lib/browser.mjs';
import { BASE, selected } from './pages.mjs';
import { fileFor } from './serve.mjs';

const SITE = 'https://samarthrana.github.io';
const MAX_BYTES = 300 * 1024;

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function card({ kicker, lines, display }) {
  const title = display
    ? `<h1 class="display">${lines.map((line, i) => `<span${i ? ' class="accent"' : ''}>${escape(line)}</span>`).join('')}</h1>`
    : `<h1 class="line">${escape(lines.join(' '))}</h1>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="${BASE}/css/tokens.css">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Epilogue:wght@500;600&family=Geist:wght@400;500&display=block">
<style>
  html, body { margin: 0; }
  body { width: 1200px; height: 627px; box-sizing: border-box; display: flex; flex-direction: column;
    padding: 64px 72px 0; background: var(--night); color: var(--on-night); font-family: var(--font-body);
    border-bottom: 10px solid var(--sage); }
  .who { font: 600 28px/1 var(--font-head); color: var(--on-night); }
  .kicker { margin-top: 14px; font-size: 24px; color: var(--on-night-3); }
  .display { margin: auto 0 0; font: 400 118px/1.02 var(--font-display); text-transform: uppercase; }
  .display span { display: block; }
  .accent { color: var(--mint); }
  .line { margin: auto 0 0; max-width: 24ch; font: 600 64px/1.1 var(--font-head); text-wrap: balance; }
  .site { margin: 40px 0 44px; font-size: 22px; color: var(--mint); }
</style></head><body>
<div class="who">Samarth Rana</div>
<div class="kicker">${escape(kicker)}</div>
${title}
<div class="site">samarthrana.github.io</div>
</body></html>`;
}

/** Reads the card text and the og:image path from a page. */
async function readPage(page, path) {
  await page.goto(BASE + path, { waitUntil: 'load' });
  return page.evaluate(() => {
    const text = (selector) => document.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim() ?? '';
    const image = document.querySelector('meta[property="og:image"]')?.content ?? '';
    const headline = [...document.querySelectorAll('.headline__line')].map((el) => el.textContent.trim());
    return {
      image,
      display: headline.length > 0,
      lines: headline.length ? headline : [text('h1') || document.title],
      kicker: text('.page-head__kicker') || text('.bar__role') || document.querySelector('meta[property="og:description"]')?.content || '',
    };
  });
}

let failures = 0;
for (const { path } of selected()) {
  const { result } = await withPage(async (page) => {
    const info = await readPage(page, path);
    if (!info.image.startsWith(`${SITE}/`)) return { problem: `og:image is not on ${SITE}: "${info.image}"` };
    const file = fileFor(info.image.slice(SITE.length));
    if (!file || !file.endsWith('.png')) return { problem: `og:image does not map to a local .png: ${info.image}` };
    await page.setViewportSize({ width: 1200, height: 627 });
    await page.setContent(card(info), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ type: 'png' });
    await writeFile(file, png);
    return { file, bytes: png.length };
  });
  if (result.problem) {
    console.log(`FAIL ${path}: ${result.problem}`);
    failures += 1;
  } else if (result.bytes > MAX_BYTES) {
    console.log(`FAIL ${path}: ${result.file} is ${Math.round(result.bytes / 1024)} KB (max 300)`);
    failures += 1;
  } else {
    console.log(`ok   ${path} → ${result.file} (${Math.round(result.bytes / 1024)} KB)`);
  }
}
process.exitCode = failures ? 1 : 0;
