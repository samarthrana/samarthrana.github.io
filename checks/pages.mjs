// Every page the gates cover. tools/check_portfolio_claims.py (Resume-Building) mirrors this list.
export const PAGES = [
  { path: '/', kind: 'hub' },
  { path: '/how-i-check/', kind: 'reading' },
  { path: '/idh-prd/idh-case-study.html', kind: 'reading' },
  { path: '/idh-prd/prd.html', kind: 'reading' },
  { path: '/parivartan-dashboard-/hdfc-case-study.html', kind: 'reading' },
  { path: '/samavesh-prototype/', kind: 'artifact' },
  { path: '/parivartan-dashboard-/', kind: 'artifact' },
  { path: '/health-app-flows/', kind: 'artifact' },
];

export const BASE = process.env.BASE_URL ?? 'http://localhost:4321';

/** Pages named on the command line (any part of the path; `/` alone means the hub), or all of them: `node a11y.mjs idh`. */
export function selected(args = process.argv.slice(2)) {
  const pages = args.length ? PAGES.filter((page) => args.some((arg) => (arg === '/' ? page.path === '/' : page.path.includes(arg)))) : PAGES;
  if (!pages.length) throw new Error(`No page matches: ${args.join(' ')}`);
  return pages;
}
