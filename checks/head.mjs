// Head gate: every page in PAGES carries the full head the plan requires, and its link-preview image is real.
// Fails on: no doctype, lang other than "en", robots other than "noindex, nofollow", a missing description,
// og:title, og:description, og:image:alt or favicon, or an og:image that is not an absolute
// https://samarthrana.github.io URL, does not load, or is not a 1200×627 PNG.
// Locally (BASE is not the live site) the og:image is fetched from BASE at the same path.
import { BASE, selected } from './pages.mjs';

const SITE = 'https://samarthrana.github.io';

/** Width and height from a PNG's IHDR chunk, or null if the bytes are not a PNG. */
export function pngSize(bytes) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || signature.some((b, i) => bytes[i] !== b)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Problems in one page's HTML head (static parse: these tags must not depend on JavaScript). */
export function headProblems(html) {
  const problems = [];
  const head = html.split(/<\/head>/i)[0];
  const meta = (attr, value) => {
    const tag = head.match(new RegExp(`<meta\\b[^>]*\\b${attr}=["']${value}["'][^>]*>`, 'i'))?.[0];
    return tag?.match(/\bcontent=["']([^"']*)["']/i)?.[1]?.trim();
  };
  if (!/^\s*<!doctype html>/i.test(html)) problems.push('no <!DOCTYPE html>');
  if (!/<html\b[^>]*\blang=["']en["']/i.test(html)) problems.push('<html> lacks lang="en"');
  if (meta('name', 'robots') !== 'noindex, nofollow') problems.push(`robots is "${meta('name', 'robots') ?? ''}", not "noindex, nofollow"`);
  for (const [attr, value] of [['name', 'description'], ['property', 'og:title'], ['property', 'og:description'], ['property', 'og:image:alt']]) {
    if (!meta(attr, value)) problems.push(`missing ${value}`);
  }
  if (!/<link\b[^>]*\brel=["'](?:shortcut )?icon["'][^>]*\bhref=["'][^"']+["']/i.test(head)) problems.push('missing favicon link');
  return { problems, image: meta('property', 'og:image') ?? '' };
}

async function main() {
  let failures = 0;
  for (const { path } of selected()) {
    const problems = [];
    const response = await fetch(BASE + path);
    if (!response.ok) {
      problems.push(`page missing (${response.status})`);
    } else {
      const { problems: found, image } = headProblems(await response.text());
      problems.push(...found);
      if (!image.startsWith(`${SITE}/`)) {
        problems.push(`og:image is not an absolute ${SITE} URL: "${image}"`);
      } else {
        const url = BASE === SITE ? image : BASE + image.slice(SITE.length);
        const imageResponse = await fetch(url);
        if (!imageResponse.ok) {
          problems.push(`og:image returns ${imageResponse.status}: ${url}`);
        } else {
          const size = pngSize(new Uint8Array(await imageResponse.arrayBuffer()));
          if (!size) problems.push(`og:image is not a PNG: ${url}`);
          else if (size.width !== 1200 || size.height !== 627) problems.push(`og:image is ${size.width}×${size.height}, not 1200×627`);
        }
      }
    }
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${path}`);
    for (const problem of problems) console.log(`     ${problem}`);
    failures += problems.length;
  }
  console.log(failures ? `head: ${failures} problem(s)` : 'head: all pass');
  process.exitCode = failures ? 1 : 0;
}

if (process.argv[1]?.endsWith('head.mjs')) await main();
