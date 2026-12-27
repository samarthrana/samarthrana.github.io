// Contrast gate: reads css/tokens.css and checks every text pair the design spec (§6) relies on.
// Also fails if --sage (2.64:1, markers only) is ever used as a text colour in the site's CSS.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { HUB } from './serve.mjs';

const CSS_DIR = join(HUB, 'css');

// [text token, background token, minimum ratio]
const PAIRS = [
  ['--on-night', '--night', 4.5],
  ['--on-night-2', '--night-2', 4.5],
  ['--on-night-3', '--night', 4.5],
  ['--mint', '--night', 4.5],
  ['--night', '--mint', 4.5],
  ['--ink', '--ivory', 4.5],
  ['--ink-3', '--ivory-2', 4.5],
  ['--on-forest', '--forest', 4.5],
];

export function parseTokens(css) {
  const tokens = {};
  for (const [, name, value] of css.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-f]{3,8})\b/gi)) tokens[name] = value;
  return tokens;
}

function luminance(hex) {
  const full = hex.length === 4 ? hex.replace(/\w/g, (c) => c + c) : hex;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

async function main() {
  let css;
  try {
    css = await readFile(join(CSS_DIR, 'tokens.css'), 'utf8');
  } catch {
    console.log('FAIL tokens.css not found');
    process.exitCode = 1;
    return;
  }
  const tokens = parseTokens(css);
  const problems = [];
  for (const [text, bg, min] of PAIRS) {
    if (!tokens[text] || !tokens[bg]) {
      problems.push(`missing token: ${tokens[text] ? bg : text}`);
      continue;
    }
    const r = ratio(tokens[text], tokens[bg]);
    console.log(`${r >= min ? 'ok  ' : 'FAIL'} ${text} on ${bg}: ${r.toFixed(2)}:1 (needs ${min})`);
    if (r < min) problems.push(`${text} on ${bg} is ${r.toFixed(2)}:1`);
  }
  for (const file of (await readdir(CSS_DIR)).filter((name) => name.endsWith('.css'))) {
    const source = await readFile(join(CSS_DIR, file), 'utf8');
    if (/(^|[\s;{])color\s*:\s*var\(--sage\)/m.test(source)) problems.push(`${file}: --sage used as text colour`);
  }
  for (const problem of problems) console.log(`FAIL ${problem}`);
  console.log(problems.length ? `contrast: ${problems.length} problem(s)` : 'contrast: all pass');
  process.exitCode = problems.length ? 1 : 0;
}

await main();
