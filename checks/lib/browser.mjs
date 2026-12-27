import { chromium } from 'playwright';

const WEB_FONTS = /fonts\.(googleapis|gstatic)\.com|\.(woff2?|ttf|otf)(\?|$)/;

/**
 * Run `fn` on a fresh page. Resolves to `{ result, errors }`, where `errors` holds every
 * uncaught exception and console error so far (`fn` also gets the live array).
 */
export async function withPage(fn, {
  width = 1366,
  height = 800,
  reducedMotion = false,
  blockFonts = false,
  javaScriptEnabled = true,
} = {}) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      viewport: { width, height },
      reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
      javaScriptEnabled,
    });
    if (blockFonts) await context.route(WEB_FONTS, (route) => route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`${message.text()} ${message.location().url}`.trim());
    });
    const result = await fn(page, errors);
    return { result, errors };
  } finally {
    await browser.close();
  }
}
