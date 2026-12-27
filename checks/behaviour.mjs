// The hub with JavaScript on: tabbed project viewer, hash and keyboard control, copy-email,
// the dot field, the facts count-up and the portal recording. DOM state only, no layout.
import { withPage } from './lib/browser.mjs';
import { BASE } from './pages.mjs';

const ORDER = ['portal', 'farmer', 'health', 'ai', 'csr'];
const EMAIL = 'samarthrana1608@gmail.com';

const problems = [];
let count = 0;
// `node behaviour.mjs CLS`: only the cases whose name contains the given text.
const only = process.argv[2];

/** Run one case on a fresh hub page; any failed expectation or console error fails it. */
async function test(name, fn, { hash = '', init, before, waitUntil = 'load', expectedError, ...options } = {}) {
  if (only && !name.includes(only)) return;
  count += 1;
  const found = [];
  const expect = (label, actual, wanted) => {
    const [a, w] = [JSON.stringify(actual), JSON.stringify(wanted)];
    if (a !== w) found.push(`${label}: got ${a}, expected ${w}`);
  };
  try {
    const { errors } = await withPage(async (page) => {
      page.setDefaultTimeout(4000);
      if (init) await page.addInitScript(init);
      if (before) await before(page);
      await page.goto(`${BASE}/${hash}`, { waitUntil });
      await fn(page, expect);
    }, options);
    found.push(...errors.filter((error) => !expectedError?.test(error)));
  } catch (error) {
    found.push(error.message.split('\n').slice(0, 3).join(' '));
  }
  console.log(`${found.length ? 'FAIL' : 'ok  '} ${name}`);
  for (const problem of found) console.log(`     ${problem}`);
  if (found.length) problems.push(name);
}

const state = (page) => page.evaluate(() => ({
  shown: [...document.querySelectorAll('section.project')].filter((el) => !el.hidden).map((el) => el.id).join(),
  built: [...document.querySelectorAll('.project:not([hidden]) .project__build')].some((el) => !el.hidden),
  hash: location.hash,
  pos: document.querySelector('.viewer__pos').textContent,
  selected: [...document.querySelectorAll('[role=tab][aria-selected=true]')].map((el) => el.id).join(),
  focus: document.activeElement === document.body ? '' : document.activeElement.id || document.activeElement.className,
}));

async function expectProject(page, expect, label, id, built = false, wanted = `#${id}${built ? '-build' : ''}`) {
  const { shown, built: isBuilt, hash, pos, selected } = await state(page);
  expect(label, { shown, built: isBuilt, hash, pos, selected }, {
    shown: id,
    built,
    hash: wanted,
    pos: `${ORDER.indexOf(id) + 1} of 5`,
    selected: `tab-${id}`,
  });
}

await test('tabs are built with the full ARIA wiring and the JS-only controls appear', async (page, expect) => {
  await expectProject(page, expect, 'initial', 'portal', false, '');
  const tabs = await page.locator('[role=tablist] > button[role=tab]').evaluateAll((els) => els.map((el) => [
    el.id, el.type, el.getAttribute('aria-controls'), el.tabIndex,
    el.querySelector('.tab__label')?.textContent, el.querySelector('.tab__metric')?.textContent,
  ]));
  expect('tab ids', tabs.map((t) => t[0]), ORDER.map((id) => `tab-${id}`));
  expect('first tab', tabs[0], ['tab-portal', 'button', 'portal', 0, 'Scholarship portal', '38 screens']);
  expect('roving tabindex', tabs.map((t) => t[3]), [0, -1, -1, -1, -1]);
  expect('panels', await page.locator('section.project').evaluateAll((els) => els.map(
    (el) => `${el.getAttribute('role')} ${el.getAttribute('aria-labelledby')}`,
  )), ORDER.map((id) => `tabpanel tab-${id}`));
  expect('still hidden', await page.locator('.viewer__tabs[hidden], .viewer__pos[hidden], .build-toggle[hidden], .project__next[hidden], #copy-email[hidden]').count(), 0);
  expect('entering on load', await page.locator('.is-entering').count(), 0);
  // The tab already says "2 of 5"; a live readout would announce it twice.
  expect('position readout: tag, aria-hidden', await page.locator('.viewer__pos').evaluate((el) => [el.tagName, el.getAttribute('aria-hidden')]), ['P', 'true']);
});

await test('clicking a tab shows that project and focuses the tab', async (page, expect) => {
  await page.click('#tab-farmer');
  await expectProject(page, expect, 'farmer', 'farmer');
  expect('focus', (await state(page)).focus, 'tab-farmer');
  expect('visible', await page.locator('section.project').evaluateAll((els) => els.filter((el) => el.checkVisibility()).map((el) => el.id)), ['farmer']);
  expect('fade class', await page.locator('#farmer.is-entering').count(), 1);
  expect('tabindex', await page.locator('[role=tab][tabindex="0"]').getAttribute('id'), 'tab-farmer');
});

await test('number and arrow keys work from inside the viewer and leave a surviving focus alone', async (page, expect) => {
  await page.evaluate(() => document.querySelector('.viewer__head').insertAdjacentHTML('beforeend', '<button id="stay" type="button">x</button>'));
  await page.focus('#stay');
  await page.keyboard.press('3');
  await expectProject(page, expect, 'key 3', 'health');
  expect('focus', (await state(page)).focus, 'stay');
  await page.keyboard.press('5');
  await page.keyboard.press('ArrowRight');
  await expectProject(page, expect, 'ArrowRight from csr', 'portal');
  await page.keyboard.press('ArrowLeft');
  await expectProject(page, expect, 'ArrowLeft from portal', 'csr');
  for (const key of ['6', '0', 'Control+1', 'Alt+1', 'Meta+1', 'Shift+ArrowRight', 'Control+ArrowRight']) await page.keyboard.press(key);
  await expectProject(page, expect, 'ignored keys', 'csr');
});

await test('a key that hides the focused control hands focus to its twin', async (page, expect) => {
  await page.focus('#portal .build-toggle');
  await page.keyboard.press('3');
  await expectProject(page, expect, 'key 3', 'health');
  expect('focus', await page.evaluate(() => [document.activeElement.closest('.project')?.id, document.activeElement.className]), ['health', 'build-toggle']);
});

await test('shortcuts do nothing, and block nothing, with focus outside the viewer', async (page, expect) => {
  await page.evaluate(() => {
    window.blocked = [];
    addEventListener('keydown', (event) => { if (event.defaultPrevented) window.blocked.push(event.key); });
  });
  for (const target of [null, '.bar a[download]']) {
    if (target) await page.focus(target);
    for (const key of ['3', 'ArrowRight', 'ArrowLeft']) await page.keyboard.press(key);
  }
  await expectProject(page, expect, 'unchanged', 'portal', false, '');
  expect('default prevented', await page.evaluate(() => window.blocked), []);
});

await test('arrows, Home and End inside the tablist move focus with the selection', async (page, expect) => {
  await page.focus('#tab-portal');
  await page.keyboard.press('ArrowRight');
  await expectProject(page, expect, 'ArrowRight', 'farmer');
  expect('focus', (await state(page)).focus, 'tab-farmer');
  await page.keyboard.press('End');
  await expectProject(page, expect, 'End', 'csr');
  await page.keyboard.press('Home');
  await expectProject(page, expect, 'Home', 'portal');
  expect('focus after Home', (await state(page)).focus, 'tab-portal');
});

await test('keys typed into form fields are left alone', async (page, expect) => {
  await page.evaluate(() => document.querySelector('#projects').insertAdjacentHTML('afterbegin', '<input id="i"><textarea id="t"></textarea><select id="s"><option>a</option></select><div id="c" contenteditable><b>x</b></div>'));
  for (const field of ['#i', '#t', '#s', '#c b']) {
    await page.focus(field === '#c b' ? '#c' : field);
    await page.keyboard.press('3');
    await page.keyboard.press('ArrowRight');
  }
  await expectProject(page, expect, 'unchanged', 'portal', false, '');
  expect('typed', await page.inputValue('#i'), '3');
});

await test('Next advances, wraps and keeps keyboard focus on a Next button', async (page, expect) => {
  await page.click('#portal .project__next');
  await expectProject(page, expect, 'next', 'farmer');
  await page.keyboard.press('Enter');
  await expectProject(page, expect, 'Enter on the focused Next', 'health');
  await page.keyboard.press('5');
  await page.click('#csr .project__next');
  await expectProject(page, expect, 'wrap', 'portal');
  expect('focus', await page.evaluate(() => document.activeElement.closest('.project')?.id), 'portal');
});

await test('on a phone, Next brings the selected tab into the strip without moving the page', async (page, expect) => {
  await page.evaluate(() => scrollTo(0, document.querySelector('.project__actions').getBoundingClientRect().top + scrollY - 300));
  for (let i = 0; i < 4; i += 1) await page.locator('.project:not([hidden]) .project__next').evaluate((el) => el.click());
  await expectProject(page, expect, 'after four Nexts', 'csr');
  expect('tab inside the strip', await page.evaluate(() => {
    const strip = document.querySelector('.viewer__tabs').getBoundingClientRect();
    const tab = document.querySelector('#tab-csr').getBoundingClientRect();
    return tab.left >= strip.left - 1 && tab.right <= strip.right + 1;
  }), true);
  // The strip was scrolled out of view above; revealing the tab must not pull the page back up to it.
  expect('strip still above the screen', await page.evaluate(() => document.querySelector('.viewer__tabs').getBoundingClientRect().bottom < 0), true);
}, { width: 390, height: 844 });

await test('the build layer toggles and stays open across projects', async (page, expect) => {
  await page.click('#tab-farmer');
  await page.click('#farmer .build-toggle');
  await expectProject(page, expect, 'opened', 'farmer', true);
  expect('expanded', await page.locator('#farmer .build-toggle').getAttribute('aria-expanded'), 'true');
  await page.click('#farmer .project__next');
  await expectProject(page, expect, 'next keeps it open', 'health', true);
  expect('expanded there', await page.locator('#health .build-toggle').getAttribute('aria-expanded'), 'true');
  await page.click('#health .build-toggle');
  await expectProject(page, expect, 'closed', 'health');
  expect('collapsed', await page.locator('.build-toggle[aria-expanded="true"]').count(), 0);
});

await test('a #<id>-build link opens that project with the build layer', async (page, expect) => {
  await expectProject(page, expect, 'load', 'ai', true);
}, { hash: '#ai-build' });

await test('a #<id> link opens that project', async (page, expect) => {
  await expectProject(page, expect, 'load', 'csr');
}, { hash: '#csr' });

for (const hash of ['#foo', '#ai-bogus', '#ai-build-x', '#build-ai', '#-build', '#%', '#projects']) {
  await test(`unknown hash ${hash} falls back to the first project`, async (page, expect) => {
    await expectProject(page, expect, 'load', 'portal');
  }, { hash });
}

for (const [hash, wanted] of [['', ''], ['#foo', '#portal']]) {
  for (const size of [{ width: 390, height: 844 }, { width: 1366, height: 768 }]) {
    await test(`/${hash} at ${size.width} px opens at the top with hash "${wanted}"`, async (page, expect) => {
      await page.waitForTimeout(300);
      expect('scrollY, hash', await page.evaluate(() => [scrollY, location.hash]), [0, wanted]);
    }, { hash, ...size });
  }
}

await test('a hash changed after load is followed; the skip link keeps the current project', async (page, expect) => {
  const go = async (hash) => {
    await page.evaluate((value) => new Promise((done) => {
      addEventListener('hashchange', () => done(), { once: true });
      location.hash = value;
    }), hash);
  };
  await go('health-build');
  await expectProject(page, expect, '#health-build', 'health', true);
  await go('projects');
  await expectProject(page, expect, '#projects', 'health', true);
  await go('nonsense');
  await expectProject(page, expect, '#nonsense', 'portal');
});

await test('changing project adds no history entries', async (page, expect) => {
  const before = await page.evaluate(() => history.length);
  await page.click('#tab-ai');
  await page.keyboard.press('2');
  expect('history.length', await page.evaluate(() => history.length), before);
});

// [visible text, accessible name, styling hook, what the status region says]
const label = (page) => page.locator('#copy-email').evaluate((el) => [
  el.textContent.trim(), el.getAttribute('aria-label'), el.dataset.state ?? null, document.querySelector('#copy-status').textContent,
]);
const COPIED = ['Copied', 'Copy email address', 'copied', 'Copied'];

await test('copy email writes the address, says Copied for 1.8 s, then restores', async (page, expect) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install();
  await page.click('#copy-email');
  await page.waitForFunction(() => document.querySelector('#copy-email').textContent.trim() === 'Copied');
  expect('clipboard', await page.evaluate(() => navigator.clipboard.readText()), EMAIL);
  expect('copied', await label(page), COPIED);
  expect('status region', await page.locator('#copy-status').evaluate((el) => [el.getAttribute('role'), el.checkVisibility(), el.getBoundingClientRect().width]), ['status', true, 1]);
  await page.clock.runFor(1000);
  await page.click('#copy-email');
  await page.clock.runFor(1000);
  expect('a second click restarts the timer', await label(page), COPIED);
  await page.clock.runFor(900);
  expect('restored', await label(page), ['Copy email', 'Copy email address', null, '']);
});

async function expectAddress(page, expect) {
  await page.click('#copy-email');
  const shown = page.locator('a#copy-email');
  await shown.waitFor();
  expect('address', [await shown.textContent(), await shown.getAttribute('href')], [EMAIL, `mailto:${EMAIL}`]);
  expect('selected', await page.evaluate(() => String(getSelection())), EMAIL);
  expect('focused', (await state(page)).focus, 'copy-email');
  expect('no stale aria-label', await shown.getAttribute('aria-label'), null);
  expect('status region', await page.locator('#copy-status').textContent(), 'Could not copy. The address is shown and selected, ready to copy.');
}

await test('a refused clipboard shows the address, selected', async (page, expect) => {
  await page.context().grantPermissions([]);
  await expectAddress(page, expect);
}, { init: () => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); } });

await test('no Clipboard API (insecure context) shows the address, selected', expectAddress, {
  init: () => { Object.defineProperty(navigator, 'clipboard', { value: undefined }); },
});

const video = (page) => page.locator('#portal video').evaluate((el) => ({ autoplay: el.autoplay, controls: el.controls, paused: el.paused }));
const playing = (page) => page.waitForFunction(() => !document.querySelector('#portal video').paused);

await test('the recording plays, pauses while its panel is hidden and resumes', async (page, expect) => {
  await playing(page);
  expect('playing', await video(page), { autoplay: true, controls: true, paused: false });
  await page.click('#tab-farmer');
  expect('hidden', (await video(page)).paused, true);
  await page.click('#tab-portal');
  await playing(page);
});

await test('a recording the reader paused stays paused', async (page, expect) => {
  await playing(page);
  await page.locator('#portal video').evaluate((el) => el.pause());
  await page.click('#tab-portal');
  await page.click('#tab-farmer');
  await page.click('#tab-health');
  await page.click('#tab-portal');
  await page.waitForTimeout(300);
  expect('paused', (await video(page)).paused, true);
});

await test('reduced motion: a recording the reader started pauses when hidden and is not restarted', async (page, expect) => {
  await page.locator('#portal video').evaluate((el) => el.play());
  await page.click('#tab-farmer');
  expect('hidden', (await video(page)).paused, true);
  await page.click('#tab-portal');
  await page.waitForTimeout(300);
  expect('back', (await video(page)).paused, true);
}, { reducedMotion: true });

await test('the recording does not play behind a deep link to another project', async (page, expect) => {
  await page.waitForTimeout(500);
  expect('paused', (await video(page)).paused, true);
  await page.click('#tab-portal');
  await playing(page);
}, { hash: '#farmer' });

await test('blocked autoplay leaves the poster, offers controls and logs nothing', async (page, expect) => {
  await page.waitForTimeout(500);
  expect('video', await video(page), { autoplay: false, controls: true, paused: true });
  expect('poster', await page.locator('#portal video').getAttribute('poster'), 'assets/products/portal-poster.webp');
  await page.click('#tab-farmer');
  await page.click('#tab-portal');
}, { init: () => { HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('blocked', 'NotAllowedError')); } });

await test('reduced motion: no autoplay, controls, no dot field, no count-up', async (page, expect) => {
  await page.click('#tab-farmer');
  await page.click('#tab-portal');
  await page.waitForTimeout(300);
  expect('video', await video(page), { autoplay: false, controls: true, paused: true });
  expect('canvas', await page.locator('canvas').count(), 0);
  expect('count-up', await page.evaluate(() => window.seen), []);
}, {
  reducedMotion: true,
  init: () => {
    window.seen = [];
    new MutationObserver((records) => {
      for (const { addedNodes } of records) {
        for (const node of addedNodes) if (document.readyState !== 'loading' && node.matches?.('.facts__num')) window.seen.push(node.textContent);
      }
    }).observe(document, { childList: true, subtree: true });
  },
});

const pixels = (page) => page.evaluate(() => document.querySelector('canvas.field').toDataURL());

await test('the dot field drifts in --dot, is DPR-capped, resizes and stays out of the way', async (page, expect) => {
  const info = () => page.evaluate(() => {
    const canvas = document.querySelector('canvas.field');
    return [canvas.getAttribute('aria-hidden'), canvas.tabIndex, canvas.width / document.documentElement.clientWidth];
  });
  expect('hidden, unfocusable, DPR 2', await info(), ['true', -1, 2]);
  const first = await pixels(page);
  await page.waitForTimeout(400);
  expect('moving', (await pixels(page)) !== first, true);
  expect('colour', await page.evaluate(() => {
    const ctx = document.querySelector('canvas.field').getContext('2d');
    const probe = document.createElement('canvas').getContext('2d');
    probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--dot').trim();
    return ctx.fillStyle === probe.fillStyle;
  }), true);
  await page.setViewportSize({ width: 800, height: 600 });
  await page.waitForTimeout(100);
  expect('resized', (await info())[2], 2);
}, { init: () => { Object.defineProperty(window, 'devicePixelRatio', { get: () => 3 }); } });

await test('the dot field pauses while the document is hidden', async (page, expect) => {
  const hide = (hidden) => page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await hide(true);
  const still = await pixels(page);
  await page.waitForTimeout(400);
  expect('paused', (await pixels(page)) === still, true);
  await hide(false);
  await page.waitForTimeout(400);
  expect('resumed', (await pixels(page)) !== still, true);
});

await test('the dot field comes to rest within 5 s and stays there', async (page, expect) => {
  const still = async (ms) => {
    const before = await pixels(page);
    await page.clock.runFor(ms);
    return (await pixels(page)) === before;
  };
  await page.clock.runFor(1000);
  expect('moving at 1 s', await still(200), false);
  await page.clock.runFor(4000);
  expect('still after 5.2 s', await still(1000), true);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  expect('no restart', await still(1000), true);
}, { before: async (page) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
} });

const facts = (page) => page.locator('.facts dt').evaluateAll((els) => els.map((el) => {
  const heard = [...el.querySelectorAll('.facts__num:not([aria-hidden])')].map((n) => n.textContent);
  const drawn = el.querySelector('.facts__num[aria-hidden]')?.textContent ?? null;
  return [heard.join('|'), drawn];
}));

await test('facts count up once; ranges are left alone and screen readers get the final value', async (page, expect) => {
  await page.clock.runFor(200);
  const mid = await facts(page);
  expect('heard', mid.map((f) => f[0]), ['5', '3–4', '27,800+']);
  expect('range not animated', mid[1][1], null);
  expect('counting', /^\d{1,2},\d{3}\+$/.test(mid[2][1]) && mid[2][1] !== '27,800+', true);
  await page.clock.runFor(2000);
  expect('settled', await facts(page), [['5', null], ['3–4', null], ['27,800+', null]]);
  expect('no leftover style', await page.locator('.facts__num[style]:not([style=""])').count(), 0);
}, { before: async (page) => {
  // Freeze time before the page loads so the count can be read mid-way.
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
} });

// A slow module must not move the page: the first paint (before viewer.js runs) already has the JS layout.
// Locally the module arrives before the first paint, so it is held back 400 ms, as on a slow first visit.
const slowModule = (page) => page.route('**/js/main.js', async (route) => {
  await new Promise((done) => { setTimeout(done, 400); });
  await route.continue();
});

for (const [width, height, hash] of [[1350, 940, ''], [1440, 900, ''], [412, 823, ''], [1440, 900, '#farmer'], [412, 823, '#farmer']]) {
  await test(`at ${width}×${height}, /${hash} with a slow script shifts the layout by at most 0.05 (CLS)`, async (page, expect) => {
    await page.locator('#tab-portal').waitFor();
    await page.waitForTimeout(1000);
    const { cls, sources } = await page.evaluate(() => window.shifts);
    expect(`CLS (${sources.join('; ')})`, cls <= 0.05 ? 'at most 0.05' : Number(cls.toFixed(3)), 'at most 0.05');
  }, {
    width,
    height,
    hash,
    before: slowModule,
    init: () => {
      window.shifts = { cls: 0, sources: [] };
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue;
          window.shifts.cls += entry.value;
          const moved = entry.sources.map(({ node, previousRect, currentRect }) => `${node?.id || node?.className || node?.nodeName} ${Math.round(previousRect.y)}→${Math.round(currentRect.y)}`);
          window.shifts.sources.push(`${entry.value.toFixed(3)} ${moved.join(', ')}`);
        }
      }).observe({ type: 'layout-shift', buffered: true });
    },
  });
}

// Before the module runs, the tab strip and Copy email are held as invisible boxes of their real size, and only
// the project the page will open shows; a module that cannot load leaves the whole JS-off page instead.
for (const width of [1440, 390]) {
  await test(`at ${width} px, before the script runs the page reserves the strip and shows one project`, async (page, expect) => {
    // `load` waits for the held module, so the page is read as soon as its HTML, CSS and fonts are in.
    await page.waitForFunction(() => document.querySelector('.site-foot') && [...document.querySelectorAll('link[rel="stylesheet"]')].every((link) => link.sheet));
    await page.evaluate(() => document.fonts.ready);
    const read = () => page.evaluate(() => {
      const shown = (selector) => [...document.querySelectorAll(selector)].filter((el) => el.checkVisibility({ visibilityProperty: true }));
      return {
        shown: shown('section.project').map((el) => el.id).join(),
        builds: shown('.project__build').length,
        controls: shown('.viewer__tabs, #copy-email').length,
        strip: document.querySelector('.viewer__tabs').getBoundingClientRect().height,
        email: document.querySelector('#copy-email').getBoundingClientRect().width,
      };
    });
    const early = await read();
    expect('before the script: shown, build layers, visible placeholders', [early.shown, early.builds, early.controls], ['portal', 0, 0]);
    // Chromium matches :target only once the script has run; other browsers may match it while parsing.
    await page.evaluate(() => { location.hash = 'health'; });
    expect('a #health target before the script', (await read()).shown, 'health');
    await page.evaluate(() => window.release());
    await page.locator('#tab-portal').waitFor();
    const late = await page.evaluate(() => ({
      strip: document.querySelector('.viewer__tabs').getBoundingClientRect().height,
      email: document.querySelector('#copy-email').getBoundingClientRect().width,
    }));
    const near = (a, b) => (Math.abs(a - b) <= 1 ? 'within 1 px' : `${a.toFixed(1)} then ${b.toFixed(1)}`);
    expect('tab strip height, placeholder then real', near(early.strip, late.strip), 'within 1 px');
    expect('Copy email width, placeholder then real', near(early.email, late.email), 'within 1 px');
  }, {
    width,
    height: 900,
    waitUntil: 'commit',
    // Hold the module until the test has measured the page without it.
    before: async (page) => {
      let release;
      const held = new Promise((done) => { release = done; });
      await page.exposeFunction('release', () => release());
      await page.route('**/js/main.js', async (route) => {
        await held;
        await route.continue();
      });
    },
  });
}

await test('a script that cannot load leaves every project and build layer readable', async (page, expect) => {
  expect('visible', await page.locator('section.project, .project__build').evaluateAll((els) => els.filter((el) => el.checkVisibility()).length), 10);
  expect('placeholders gone', await page.locator('.viewer__tabs, #copy-email').count(), 0);
}, {
  before: (page) => page.route('**/js/main.js', (route) => route.abort()),
  expectedError: /^Failed to load resource: net::ERR_FAILED \S+\/js\/main\.js$/,
});

// The bar is sticky, so using its controls must leave the page where the reader scrolled it. The mouse and keyboard
// are driven directly: page.click() would do its own scrolling first. Each y is inside the page's scroll range
// (at 1280×600 the page scrolls 224 px).
for (const [width, height, y] of [[1280, 600, 200], [768, 800, 600], [390, 844, 600]]) {
  for (const clipboard of ['granted', 'refused']) {
    await test(`at ${width}×${height}, the bar's controls never scroll the page (clipboard ${clipboard})`, async (page, expect) => {
      if (clipboard === 'granted') await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      else await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
      const scrolled = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(scrollY)))));
      await page.evaluate((top) => {
        document.querySelector('.bar a[download]').focus({ preventScroll: true });
        scrollTo(0, top);
      }, y);
      expect('scrolled to', await scrolled(), y);
      const barHeight = await page.locator('.bar').evaluate((el) => el.offsetHeight);
      for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        expect(`scrollY after ${key} to ${await page.evaluate(() => document.activeElement.textContent.trim().split(/\s+/)[0])}`, await scrolled(), y);
      }
      const box = await page.locator('#copy-email').boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.locator(clipboard === 'granted' ? '#copy-email[data-state="copied"]' : 'a#copy-email').waitFor();
      // The address row makes the bar taller; the browser scrolls by that much so the content stays still.
      const grown = await page.locator('.bar').evaluate((el) => el.offsetHeight) - barHeight;
      expect('scrollY after Copy email, less the bar growth', await scrolled() - grown, y);
    }, { width, height, reducedMotion: true });
  }
}

console.log(problems.length ? `behaviour: ${problems.length} of ${count} failed` : `behaviour: all ${count} pass`);
process.exitCode = problems.length ? 1 : 0;
