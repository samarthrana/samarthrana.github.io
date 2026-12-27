// With JavaScript off the hub must still be the whole portfolio: all five projects visible
// in order, each build layer open, every proof and contact link present. Content with the
// `hidden` attribute (the skill tags until they are signed off) is exempt, and the controls
// that only work with JS (tabs, position, build toggles, Next, Copy email) must stay hidden.
import { withPage } from './lib/browser.mjs';
import { BASE } from './pages.mjs';

const ORDER = ['portal', 'farmer', 'health', 'ai', 'csr'];
const LINKS = [
  'assets/Samarth_Rana_Resume.pdf',
  'https://www.linkedin.com/in/samarth-rana',
  'mailto:samarthrana1608@gmail.com',
  'samavesh-prototype/?role=admin&screen=a-home',
  '/idh-prd/prd.html',
  '/idh-prd/idh-case-study.html',
  '/health-app-flows/',
  '/how-i-check/',
  '/parivartan-dashboard-/hdfc-case-study.html',
  '/parivartan-dashboard-/',
  'https://github.com/samarthrana/samarthrana.github.io',
];
const JS_ONLY = '.viewer__tabs, .viewer__pos, .build-toggle, .project__next, #copy-email';

const { result: problems } = await withPage(async (page) => {
  const response = await page.goto(`${BASE}/`, { waitUntil: 'load' });
  if (!response.ok()) return [`page returns ${response.status()}`];
  const found = [];

  const ids = await page.locator('article.project').evaluateAll((els) => els.map((el) => el.id));
  if (ids.join() !== ORDER.join()) found.push(`projects are [${ids}], expected [${ORDER}]`);

  let lastTop = -Infinity;
  for (const id of ORDER) {
    const article = page.locator(`article.project#${id}`);
    if (!(await article.isVisible())) {
      found.push(`#${id} is not visible`);
      continue;
    }
    const { y } = await article.boundingBox();
    if (y <= lastTop) found.push(`#${id} is not below the project before it`);
    lastTop = y;
    for (const part of await article.locator(':scope > :not([hidden])').all()) {
      if (!(await part.isVisible())) found.push(`#${id} > .${await part.getAttribute('class')} is not visible`);
    }
    if (!(await page.locator(`#build-${id}.project__build`).isVisible())) found.push(`#build-${id} is not visible`);
  }

  for (const href of LINKS) {
    const link = page.locator(`a[href="${href}"]`);
    if (!(await link.count())) found.push(`no link to ${href}`);
    else if (!(await link.filter({ visible: true }).count())) found.push(`link to ${href} is not visible`);
  }
  for (const control of await page.locator(JS_ONLY).filter({ visible: true }).all()) {
    found.push(`.${await control.getAttribute('class')} is visible but needs JavaScript`);
  }
  return found;
}, { javaScriptEnabled: false, width: 1366 });

console.log(problems.length ? 'FAIL /' : 'ok   /');
for (const problem of problems) console.log(`     ${problem}`);
console.log(problems.length ? `js-off: ${problems.length} problem(s)` : 'js-off: all pass');
process.exitCode = problems.length ? 1 : 0;
