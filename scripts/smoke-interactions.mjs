// Run npm run build first. Then use Node with Playwright and its Chromium installed:
// PLAYWRIGHT_MODULE=/absolute/path/to/playwright node scripts/smoke-interactions.mjs
// Optional SCREENSHOT_DIR writes PNGs. SPRITE_FIXTURES points to local pokesprite regular PNGs.
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = 'http://gallery.test/from-name/';
const output = process.env.SCREENSHOT_DIR;
const dist = new URL('../dist/', import.meta.url);
const html = (await readFile(new URL('index.html', dist), 'utf8'))
  .replace(/const pokespriteNames = \[[^\n]*\];/, 'const pokespriteNames = [];');
const ids = { bulbasaur: 1, pikachu: 25, 'mr-mime': 122, snorlax: 143, grookey: 810 };
const namesById = Object.fromEntries(Object.entries(ids).map(([name, id]) => [id, name]));
const testSprite = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="20" fill="#c96442"/><path d="M13 32h38" stroke="#141413" stroke-width="4"/><circle cx="32" cy="32" r="5" fill="white"/></svg>';

async function fixture(context) {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.href === base) return route.fulfill({ contentType: 'text/html', body: html });
    if (url.href.startsWith(base + '_astro/')) {
      return route.fulfill({
        contentType: 'text/javascript',
        body: await readFile(new URL(url.pathname.split('/').at(-1), new URL('_astro/', dist))),
      });
    }
    if (url.hostname === 'api.github.com') {
      return route.fulfill({ json: [{ name: 'bulbasaur.png' }], headers: { 'access-control-allow-origin': '*' } });
    }
    const token = url.pathname.split('/').at(-1);
    if (url.hostname === 'pokeapi.co') {
      return route.fulfill({
        status: Object.hasOwn(ids, token) ? 200 : 404,
        json: { id: ids[token], name: token },
        headers: { 'access-control-allow-origin': '*' },
      });
    }
    if (url.hostname === 'raw.githubusercontent.com' || url.hostname === 'play.pokemonshowdown.com') {
      const fileStem = token.split('.')[0];
      const name = namesById[fileStem] ?? fileStem;
      // Simulate an unavailable source even for a valid comparison ID.
      const missingImage = url.pathname.endsWith('/dream-world/25.svg');
      if (!Object.hasOwn(ids, name) || missingImage) return route.fulfill({ status: 404 });
      if (process.env.SPRITE_FIXTURES) {
        return route.fulfill({ path: join(process.env.SPRITE_FIXTURES, name + '.png') });
      }
      return route.fulfill({ contentType: 'image/svg+xml', body: testSprite });
    }
    return route.abort();
  });
}

async function shot(page, name) {
  if (!output) return;
  await page.screenshot({ path: join(output, name + '.png'), animations: 'disabled' });
}

async function verifyTargets(page) {
  const targets = await page.locator('button:visible, input:visible, a[href]:visible').evaluateAll((elements) =>
    elements.map((element) => {
      const { width, height } = element.getBoundingClientRect();
      return { label: element.textContent.trim() || element.id, width, height };
    }),
  );
  for (const { label, width, height } of targets) {
    assert.ok(width >= 24 && height >= 24, label + ' falls below the minimum target size');
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
}

async function waitForFocus(locator) {
  await locator.and(locator.page().locator(':focus')).waitFor();
}

if (output) await mkdir(output, { recursive: true });
for (const [width, touch, dark] of [[1280, false, false], [440, true, false], [440, true, true]]) {
  const browser = await chromium.launch({
    args: process.env.BROWSER_SINGLE_PROCESS ? ['--single-process'] : [],
  });
  try {
    const context = await browser.newContext({
      viewport: { width, height: 956 }, hasTouch: touch, isMobile: touch,
      colorScheme: dark ? 'dark' : 'light', reducedMotion: dark ? 'reduce' : 'no-preference',
    });
    await fixture(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(base);
    const compare = page.getByRole('button', { name: 'Compare all sources' });
    const back = page.getByRole('button', { name: 'Single view' });
    const query = page.getByRole('searchbox', { name: 'Pokemon name' })
      .or(page.getByRole('combobox', { name: 'Pokemon name' }));
    const search = page.getByRole('button', { name: 'Search', exact: true });
    const theme = page.getByRole('button', { name: 'Dark mode' });
    const status = page.locator('#search-status');
    const tag = width + (dark ? '-dark' : '-light');
    await page.locator('#poke-name').filter({ hasText: 'Bulbasaur' }).waitFor();
    assert.equal(await page.locator('#pokemon-names option[value="bulbasaur"]').count(), 1);
    assert.equal(await theme.getAttribute('aria-pressed'), String(dark));
    await verifyTargets(page);

    async function find(name, expected) {
      await query.fill(name);
      if (touch) await search.tap();
      else await query.press('Enter');
      await status.filter({ hasText: expected }).waitFor();
    }

    await find('  PiKaChu ', 'Showing Pikachu.');
    assert.match(await page.locator('#pokemon-img').getAttribute('src'), /\/pikachu\.png$/);
    await page.waitForFunction(() => document.querySelector('#pokemon-img').naturalWidth > 0);
    await shot(page, tag + '-single');

    if (touch) await compare.tap();
    else {
      const before = await compare.boundingBox();
      const border = await compare.evaluate((button) => getComputedStyle(button).borderColor);
      await compare.hover();
      await page.waitForFunction(([button, color]) => getComputedStyle(button).borderColor !== color,
        [await compare.elementHandle(), border]);
      assert.deepEqual(await compare.boundingBox(), before);
      await page.mouse.down();
      await page.waitForFunction((button) => getComputedStyle(button).boxShadow.includes('inset'),
        await compare.elementHandle());
      assert.deepEqual(await compare.boundingBox(), before);
      await page.mouse.move(0, 0);
      await page.mouse.up();
      await compare.focus();
      await compare.press('Enter');
      await waitForFocus(back);
      await page.keyboard.press('Tab');
    }

    assert.equal(await compare.getAttribute('aria-expanded'), 'true');
    const heading = page.getByRole('heading', { name: 'Pikachu sprites' });
    await heading.waitFor();
    const sprite = page.getByRole('link', { name: /Open sprite PokeAPI/ });
    const expectedURL = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png';
    assert.equal(await sprite.getAttribute('href'), expectedURL);
    if (!touch) {
      await waitForFocus(sprite);
      assert.equal(await sprite.evaluate((link) => getComputedStyle(link).outlineStyle), 'solid');
    }
    const popupPromise = page.waitForEvent('popup');
    if (touch) await sprite.tap();
    else await sprite.press('Enter');
    const popup = await popupPromise;
    await popup.waitForURL(expectedURL);
    await popup.close();
    const missing = page.getByRole('link', { name: /Unavailable Dream World/ });
    await missing.waitFor();
    assert.equal(await missing.getAttribute('aria-disabled'), 'true');
    assert.equal(await missing.getAttribute('href'), null);
    await verifyTargets(page);
    await shot(page, tag + '-compare');

    await find('missing-mon', 'No matching name');
    assert.equal(await query.getAttribute('aria-invalid'), 'true');
    assert.equal(await sprite.getAttribute('href'), expectedURL);
    await find('Mr. Mime', 'Showing Mr Mime.');
    await find('Snorlax', 'Showing Snorlax.');
    await find('Grookey', 'Showing Grookey.');
    assert.equal(await sprite.getAttribute('href'), expectedURL.replace('25.png', '810.png'));
    const retro = page.locator('[data-source-id="gen1-rb"] a');
    assert.equal(await retro.getAttribute('aria-disabled'), 'true');
    assert.equal(await retro.getAttribute('href'), null);
    await shot(page, tag + '-unavailable');

    if (touch) await back.tap();
    else await back.press('Enter');
    assert.equal(await compare.getAttribute('aria-expanded'), 'false');
    await waitForFocus(compare);
    if (dark) assert.equal(await compare.evaluate((button) => getComputedStyle(button).transitionDuration), '0s');
    await theme.click();
    assert.equal(await theme.getAttribute('aria-pressed'), String(!dark));
    if (!touch) {
      for (const intermediate of [640, 660, 661, 768, 1024]) {
        await page.setViewportSize({ width: intermediate, height: 956 });
        await compare.click();
        await verifyTargets(page);
        if (intermediate === 661) await shot(page, '661-dark-compare');
        await back.click();
      }
      await page.keyboard.press('r');
      await page.locator('#poke-name').filter({ hasText: 'Bulbasaur' }).waitFor();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
console.log('Gallery interaction smoke passed on desktop, intermediate widths, and light/dark touch viewports.');
