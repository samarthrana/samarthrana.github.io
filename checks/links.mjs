// Fails on: a samarthdris URL, an <a href> off the allow-list, a GitHub URL outside
// samarthrana, a same-origin URL that is not 200, a same-origin link whose #fragment names no id on its
// page (in the HTML as served), or a console error.
import { withPage } from './lib/browser.mjs';
import { BASE, SITE, selected } from './pages.mjs';

const OWN_GITHUB = /^https:\/\/github\.com\/samarthrana(\/|$)/i;
const OWN_LINKEDIN = /^https:\/\/(www\.)?linkedin\.com\/in\/samarth-rana\/?$/i;
const origin = new URL(BASE).origin;
const statuses = new Map();

async function status(url) {
  if (!statuses.has(url)) {
    statuses.set(url, fetch(url).then(async (response) => {
      await response.body?.cancel();
      return response.status;
    }, (error) => error.cause?.code ?? error.message));
  }
  return statuses.get(url);
}

const sources = new Map();

/** Whether the page `url` points into has an element with the id (or name) its #fragment names. */
async function hasTarget(url) {
  const id = decodeURIComponent(new URL(url).hash.slice(1));
  if (!id || id === 'top') return true; // the browser scrolls these to the top without an element
  const page = url.split('#')[0];
  if (!sources.has(page)) sources.set(page, fetch(page).then((response) => response.text()));
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\s(?:id|name)=["']?${escaped}["'\\s>]`).test(await sources.get(page));
}

/** Where an <a href> may point: this site, his GitHub, his LinkedIn, or an email address. */
function allowed(url) {
  const { protocol, origin: target } = new URL(url);
  return protocol === 'mailto:' || target === origin || target === SITE || OWN_GITHUB.test(url) || OWN_LINKEDIN.test(url);
}

async function problemWith(url, isLink) {
  if (/samarthdris/i.test(url)) return 'links the samarthdris account';
  if (isLink && !allowed(url)) return 'link not on the allow-list';
  const { protocol, hostname, href } = new URL(url);
  if (!protocol.startsWith('http')) return null;
  if (hostname === 'github.com' && !OWN_GITHUB.test(href)) return 'GitHub link outside samarthrana';
  // Our own live URLs (og:image and so on) are checked against the copy being tested.
  const target = href.startsWith(`${SITE}/`) ? origin + href.slice(SITE.length) : href;
  if (new URL(target).origin !== origin && hostname !== 'github.com') return null;
  const code = await status(target.split('#')[0]);
  if (code !== 200) return `returns ${code}`;
  if (isLink && new URL(target).origin === origin && !(await hasTarget(target))) return 'no element with the id its # names';
  return null;
}

let failures = 0;
for (const { path } of selected()) {
  const { result, errors } = await withPage(async (page) => {
    const response = await page.goto(BASE + path, { waitUntil: 'load' });
    if (!response.ok()) return { missing: response.status() };
    await page.waitForTimeout(500);
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href], area[href]')]
      // SVG anchors have an object for .href, so resolve the attribute.
      .map((el) => new URL(el.getAttribute('href'), el.baseURI).href));
    const urls = await page.evaluate(() => [
      ...[...document.querySelectorAll('link[href]:not([rel~="preconnect"]):not([rel~="dns-prefetch"])')].map((el) => el.href),
      ...[...document.querySelectorAll('[src]')].map((el) => el.src),
      ...[...document.querySelectorAll('video[poster]')].map((el) => el.poster),
      ...[...document.querySelectorAll('meta[property="og:image"], meta[property="og:url"]')]
        .map((el) => new URL(el.content, location.href).href),
    ]);
    return { links, urls, source: await response.text() };
  });

  const found = [];
  if (result.missing) {
    found.push(`page missing (${result.missing})`);
  } else {
    const links = new Set(result.links);
    for (const url of new Set([...links, ...result.urls])) {
      const problem = await problemWith(url, links.has(url));
      if (problem) found.push(`${problem}: ${url}`);
    }
    // Links that only scripts build are not in the DOM yet, so also read the source.
    if (/(github\.com\/samarthdris|samarthdris\.github\.io)/i.test(result.source)) {
      found.push('page source mentions a samarthdris URL');
    }
    found.push(...errors.map((error) => `console error: ${error}`));
  }
  console.log(`${found.length ? 'FAIL' : 'ok  '} ${path}`);
  for (const line of found) console.log(`     ${line}`);
  failures += found.length;
}
console.log(failures ? `links: ${failures} problem(s)` : 'links: all pass');
process.exitCode = failures ? 1 : 0;
