// axe-core on every page, desktop and phone. Fails on serious or critical violations.
import AxeBuilder from '@axe-core/playwright';
import { withPage } from './lib/browser.mjs';
import { BASE, selected } from './pages.mjs';

let failures = 0;
for (const { path } of selected()) {
  for (const width of [1366, 390]) {
    // Reduced motion, so entrance animations cannot fake a contrast failure.
    const { result } = await withPage(async (page) => {
      const response = await page.goto(BASE + path, { waitUntil: 'load' });
      if (!response.ok()) return [`page missing (${response.status()})`];
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      const { violations } = await new AxeBuilder({ page }).analyze();
      return violations
        .filter((violation) => ['serious', 'critical'].includes(violation.impact))
        .flatMap((violation) => violation.nodes.map((node) => `${violation.impact} ${violation.id}: ${node.target.join(' ')}`));
    }, { width, reducedMotion: true });

    console.log(`${result.length ? 'FAIL' : 'ok  '} ${path} @ ${width}`);
    for (const line of result) console.log(`     ${line}`);
    failures += result.length;
  }
}
console.log(failures ? `a11y: ${failures} violation(s)` : 'a11y: all pass');
process.exitCode = failures ? 1 : 0;
