# samarthrana.github.io

## What this is

Samarth Rana's portfolio: one screen that shows five client projects through their real product visuals. Each project shows the decision he made, the easy path he turned down, the result, and how the work was built and checked. The site is static HTML, CSS and a little vanilla JavaScript on GitHub Pages, with no framework and no build step. The hub and the reading pages can be read with JavaScript turned off; scripts only add the project tabs, the build-layer toggle, the copy-email button and the background dots.

The case studies and the PRD live in sibling repos on the same origin (`/idh-prd/`, `/parivartan-dashboard-/`). They link the shared stylesheets from this repo by absolute path, so the whole family uses one design system.

## Structure

```
index.html          the hub: all five projects as HTML, in order
how-i-check/        "How I check AI-built work"
css/tokens.css      colours, fonts, spacing, radii, easing (the only place literal colours appear)
css/base.css        element defaults, surfaces, focus, buttons, sticky bar, guide bar, skip link
css/hub.css         hub layout and components
css/reading.css     shared reading-page components (case studies, PRD, how-i-check)
js/main.js          starts the modules below
js/viewer.js        project tabs, build layer, deep links (#farmer, #ai-build), keyboard 1–5 and arrows
js/field.js         ambient dot field (off under reduced motion, paused in hidden tabs)
js/copy-email.js    clipboard button with a visible fallback
assets/             resume PDF, prototype recording, product images, og images, favicon
checks/             local server and the gates below
samavesh-prototype/ archived clickable prototype (see below)
```

## How it is checked

```
cd checks
npm install
npx playwright install chromium
npm run serve        # serves this repo and its sibling repos as one origin on http://localhost:4321
npm run check        # in a second terminal: runs every gate, fails if any fails
```

The siblings `idh-prd`, `parivartan-dashboard-` and `health-app-flows` must be cloned next to this repo. `checks/README.md` says what each gate fails on: links, accessibility, HTML validity, lint, contrast, dead CSS, layout at every width from 320 to 1920 px plus three laptop heights, behaviour, JavaScript-off reading, the prototype and page heads. A separate claim check, kept in a private repo, matches every number on every page to its evidence. Dated results are in `checks/CHECKS.md`.

## Archived prototype

`samavesh-prototype/` is an archived clickable prototype of a scholarship portal, kept at this address so existing links keep working. It is not site code: it is exempt from the HTML, lint and dead-CSS gates, but it is still held to the link, claim and console-error gates. All its data is demo data.
