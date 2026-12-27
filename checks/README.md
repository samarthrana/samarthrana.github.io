# Checks

Gates for the whole portfolio. They serve the hub repo and its three sibling clones
(`idh-prd`, `parivartan-dashboard-`, `health-app-flows`, all side by side) as one origin,
the way GitHub Pages does.

## Run

```
cd checks
npm install
npx playwright install chromium    # once
npm run serve                      # leave running: http://localhost:4321
npm run check                      # second terminal: every gate, non-zero exit if any fails
```

One gate: `npm run check:links` (or `check:a11y`, `check:html`, `check:lint`).
Some pages only: `node a11y.mjs idh hdfc` (any part of the path).
Against the live site: `BASE_URL=https://samarthrana.github.io npm run check`
(`check:html` and `check:lint` always read the local files).

## Gates

| Gate | Fails on |
|---|---|
| `links` | a `samarthdris` URL, an `<a href>` that is not on this site, `github.com/samarthrana`, his LinkedIn profile or `mailto:`, a GitHub URL outside `samarthrana`, a same-origin or own-GitHub URL that is not 200, a same-origin link whose `#fragment` names no element on its page, a console error, a missing page |
| `a11y` | any axe-core violation on the hub and reading pages, and any serious or critical one on the artifacts (recorded product UIs), at 1366 and 390 px (reduced motion on) |
| `html` | `html-validate:recommended` on the hub and reading pages (a missing page fails) |
| `lint` | ESLint (`../eslint.config.js`) on `js/` and `checks/`; Stylelint (`../.stylelintrc.json`) on `css/`, with literal colours allowed only in `css/tokens.css` |
| `contrast` | a text pair from the design spec (§6) under 4.5:1 in `css/tokens.css`, or `--sage` used as a text colour anywhere in `css/` |
| `dead-css` | a selector in `/css/*.css` or in a hub or reading page's inline `<style>` that matches nothing in any state (each project tab, build layer open, every `<details>` open, the copy-email address fallback; 1366 px with motion, 390 px reduced motion). Hover, focus, pseudo-elements and `[aria-…]` conditions are stripped first; reduced-motion and `@media (scripting)` blocks are skipped (the second styles the page before its script runs, which `behaviour` covers) |
| `behaviour` | with JavaScript on: tabs and their ARIA wiring, `#<id>` / `#<id>-build` links, a page that opens at the top, keys 1-5 and arrows (inside the viewer only), Next, the build layer, copy email (and its address fallback), the dot field (at rest within 5 s), the facts count-up, the portal recording, reduced motion, the page scrolling when a sticky-bar control is tabbed to or Copy email is clicked (clipboard granted and refused), layout shift above 0.05 (CLS) with `js/main.js` held back 400 ms (1350×940, 1440×900, 412×823, and `/#farmer`), more than one project or any build layer showing before the script runs, a tab-strip or Copy email placeholder not the size of the real control, a script that fails to load leaving a project hidden, or any console error. `node behaviour.mjs CLS` runs only the cases whose name contains `CLS` |
| `layout` | on the hub, at every width from 1920 to 320 px (plus 1181 and 1200, the narrowest desktop intro) and tablet portrait and landscape, every project by its real tab with the build layer closed and open, the skill tags hidden and shown, and the copy-email address fallback: sideways scroll, content spilling its box, tab text past its padding or wrapping, a tab outside the card (desktop), a headline line wrapping or wider than its column, a project control or tag wrapping or outside the card, the header name or role truncated, header items outside the bar, overlapping or on two rows, a page loaded at `#projects` or `#<id>` landing that target under the sticky bar, or more than 48 px below it while the page could scroll further, console errors. One-screen rule: at 1280×800, 1440×900 and 1920×1080 every project's actions end inside the first screen (build closed; tags hidden and shown). `node layout.mjs --block-fonts 1366 768 390` runs it without the web fonts |
| `reading-layout` | on reading pages, at every width from 1920 to 320 px plus tablet portrait and landscape: sideways scroll, content spilling its box, the contents rail overlapping the article, a heading wider than its column, a two-column decision table that has to scroll, console errors |
| `js-off` | with JavaScript off at 1366 px: a project missing, out of order or not visible, a build layer not visible, an expected link missing, or a control that needs JavaScript (tabs, position, build toggles, Next) visible |
| `prototype` | in `samavesh-prototype/`: an internal team note, requirement ID, build note (`production`, `wireframe`, `/api/method`, `track_changes`, `mock here`) or `wa.me` address anywhere in the source, an emoji (source or CSS generated content), a WhatsApp link, a missing or covered guide bar, sideways scroll, the `?role=admin&screen=a-home` deep link or any workflow screen link landing on the sign-in card or another screen, a block stuck invisible under reduced motion, the app's bottom nav on the sign-in page, a console error. Client organisation names are checked by the private claim check, not here |
| `head` | a page without the doctype, `lang="en"`, `noindex, nofollow`, description, `og:title`, `og:description`, `og:image:alt` or favicon, or whose `og:image` is not an absolute `samarthrana.github.io` URL, does not load, or is not a 1200×627 PNG |

`pages.mjs` lists the pages and their kind. `artifact` pages (the prototype, the wireframe,
the app flows) are exempt from `html` and `lint`, but not from `links` or `a11y`.
`lib/browser.mjs` is the shared Playwright wrapper: `withPage(fn, options)` resolves to
`{ result, errors }`.

A separate claim check (never-use phrases, client-internal terms, unsupported numbers) lives in
a private repo, because its term list must not be public.

## Baseline 27 Dec

First run, against the pages as they were before the rework. Failures here are expected.

| Gate | Result |
|---|---|
| `links` | only `/how-i-check/` (not built yet); the other 7 pages pass |
| `lint` | pass (no `css/` or `js/` yet) |
| `html` | 8 problems: hub 4, IDH PRD 3, HDFC case study 1 |
| `a11y` | 72 violations, below |

`a11y` (serious or critical; `/how-i-check/` counts as one "page missing" per width):

| Page | 1366 | 390 |
|---|---|---|
| `/` | pass | pass |
| `/idh-prd/idh-case-study.html` | pass | pass |
| `/idh-prd/prd.html` | pass | 1: `scrollable-region-focusable` (`.tbl-wrap`) |
| `/parivartan-dashboard-/hdfc-case-study.html` | 5: `color-contrast` (`.cs-sub`, `.stat-l` x2, `.dec-label`, `.author-info`) | 5: the same |
| `/samavesh-prototype/` | 21: `color-contrast` (sign-in card, pills, demo shortcuts) | 19: `color-contrast` |
| `/parivartan-dashboard-/` | 13 `color-contrast`, 1 `scrollable-region-focusable` (`.scroll`) | 4 `color-contrast`, 1 `scrollable-region-focusable` |
| `/health-app-flows/` | pass | pass |

## Link-preview images

`npm run og` renders each page's 1200×627 card from the page itself (its kicker and headline) and writes it to the file its `og:image` names. Re-run it after changing a page's headline, then `npm run check:head`.
