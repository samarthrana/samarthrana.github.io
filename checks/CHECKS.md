# Check results

Dated results of every gate, run against the local origin (`node serve.mjs`, http://localhost:4321) before the release push. `README.md` in this folder says what each gate fails on.

## 28 Dec 2026, before release (hub `215cd15`, idh-prd `9899518`, parivartan-dashboard- `e1dfce6`, health-app-flows `8d79eeb`)

### Gates (`node run.mjs`)

| Gate | Result |
|---|---|
| links | 1 problem, expected: `github.com/samarthrana/samarthrana.github.io/blob/main/checks/README.md` returns 404 until this repo is pushed. Re-run after the push. |
| a11y | all pass (hub and reading pages: every axe violation fails; artifacts: serious and critical) |
| html | all pass |
| lint | all pass (eslint, stylelint) |
| contrast | all pass |
| dead-css | no unused selectors (168 checked) |
| layout | all pass: 19 widths from 1920 to 320 plus 1181 and 1200, tablet portrait and landscape, every project with the build layer closed and open, skill tags shown (as shipped, signed off 28 Dec) and hidden, copy-email states, jump targets; laptop test at 8 real page areas from 1280×580 to 1920×1080 (actions row on the first screen, wide visuals show ≥95% of the picture, the phone ≥60%, ≥150 px of the visual seen above the actions): wide 100%, phone 65%, least seen 196 px (1280×580, tags shown) |
| layout, web fonts blocked (`--block-fonts 1366 768 390`) | all pass |
| reading-layout | all pass |
| behaviour | all 52 pass (includes first-paint layout shift with `main.js` held 400 ms: CLS 0.003 at 1350×940 and 1440×900, 0.005 at 412×823 on `/#farmer`) |
| js-off | all pass |
| prototype | all pass |
| head | all pass (all 8 pages, og images 1200×627) |
| claim check (private repo) | 0 findings on 12 pages |

Fallback probe (not a gate): with `viewer.js` failing to parse, `main.js` returning 404, or `field.js` throwing, all five projects show and no inert control remains.

### Lighthouse 13.9.1 (local, `npx lighthouse`, headless Chrome)

| Page | Mode | Performance | Accessibility | Best practices | SEO | CLS |
|---|---|---|---|---|---|---|
| Hub | desktop | 100 | 100 | 100 | 60 | 0.004 |
| Hub | mobile | 99 | 100 | 100 | 60 | 0.013 |
| How I check | desktop | 100 | 100 | 100 | 60 | 0.001 |
| How I check | mobile | 100 | 100 | 100 | 60 | 0.038 |
| IDH case study | desktop | 100 | 100 | 100 | 63 | 0.025 |
| IDH case study | mobile | 100 | 100 | 100 | 63 | 0.001 |

SEO fails only `is-crawlable`, which is intended: every page is `noindex, nofollow`.

Re-run 28 Dec 2026 after the visuals fix (whole pictures, pinned actions row, tags shown) and the IDH footer change: every score and CLS value identical to the table.

Before the final fix wave the hub scored 78 on desktop performance (CLS 0.56: the project card moved when the script collapsed the stacked no-JavaScript layout) and How I check scored 98 on accessibility (no `<main>`). Both are fixed above.

### Hallmark sloplint 2.0.0 (`--render`, 1440 px)

Static mode is not used for the verdict: it reads only the HTML file, so it reports the shared CSS as missing (`:focus-visible`, `overflow-x: clip`), which `css/base.css` has.

| Rule | Pages | Decision |
|---|---|---|
| FAIL 58: more than about 80 words on one screen | all five | Waived. The case studies, PRD and How I check are long-form reading pages by design. On the hub, the 261 words are the intro, the facts and the selected project's first layer. |
| REFLEX 39b: controls 40 px, not 44 to 52 | hub | Waived. One height for every control; the Unslop audit judged 40 px right for this layout. Hit targets meet WCAG 2.5.8. |
| REFLEX 44c: hero ends at 436 to 526 px of 900 | all | Waived. On the hub that measure is the facts block only; the left column runs to about 704 px beside a card ending near 846. On reading pages the head is short on purpose so the article starts on the first screen. |
| REFLEX 59: 41 to 48 px between sections | all | Waived. On the spacing scale; reading pages keep sections close so the argument reads as one piece. |
| REFLEX 77: sections about 70% wide with no visual mass | reading pages | Waived. A reading measure for long-form text, not a marketing section. The shared edges were fixed (`.wrap` 1018 px). |
| REFLEX 78: section heads 16 to 28 px | all | Waived. Spec §6 type scale for reading pages; the hub's "How I work" head was raised to 16 px at full contrast. |
| REFLEX 72: appendix box edge | PRD | Waived. It measures the closed `<details>`; open, the box is padded. |

### Unslop audit (hub and IDH case study)

Six "fix before release" items. Four were fixed in the final wave: decision tables cut off on phones, the phone action row, the 1181 to 1359 px intro squeeze and the reading pages' shared edges. Two are left to Samarth: the farmer screenshots show an all-zero mock dashboard (re-capturing with non-zero numbers would put invented values in a product screenshot), and the portal recording opens and closes on the sign-in screen.

### Reviews

- Whole-branch review (fresh context): 0 Critical, 5 Important, 12 Minor. All Important items fixed except I5 (names visible inside two hub images), which is the owner's call. Fix wave re-reviewed: every item addressed, no new Critical or Important.
- Over-engineering review: 13 safe and 2 risky simplifications. The safe deletions that tighten gates were taken (missing gate or page now fails, scaffolding for files that did not exist, duplicated constants, redundant patterns); the rest are deferred because they don't change behaviour.
