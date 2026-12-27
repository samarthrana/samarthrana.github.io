// `npm run check`: every gate that exists yet, in order. All run; any failure fails the whole.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BASE } from './pages.mjs';

const GATES = ['links', 'a11y', 'html', 'lint', 'contrast', 'dead-css', 'layout', 'reading-layout', 'behaviour', 'js-off', 'prototype', 'head'];

try {
  await fetch(BASE);
} catch {
  console.error(`Nothing is serving ${BASE}. Start it first: npm run serve`);
  process.exit(2);
}

const failed = GATES.filter((gate) => {
  const file = fileURLToPath(new URL(`${gate}.mjs`, import.meta.url));
  if (!existsSync(file)) return false;
  console.log(`\n== ${gate}`);
  return spawnSync(process.execPath, [file], { stdio: 'inherit' }).status !== 0;
});
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : '\nAll gates pass');
process.exitCode = failed.length ? 1 : 0;
