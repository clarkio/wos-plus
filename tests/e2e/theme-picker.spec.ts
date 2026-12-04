import { test, expect } from '@playwright/test';
import { blockExternalNetwork } from './e2e-harness';

/**
 * The settings dialog's theme picker (src/components/ThemeControl.astro).
 *
 * Unit tests pin the theme list (tests/unit/themes.test.ts); this checks what
 * only a real page can: that the rendered `<select>` offers every theme, that
 * picking one applies it to `<html data-theme>` straight away, and that the
 * first-paint script in WosBaseLayout restores it after a reload.
 */

const SEASONAL_THEMES = [
  ['halloween', 'Halloween'],
  ['thanksgiving', 'Thanksgiving'],
  ['christmas', 'Christmas'],
] as const;

for (const [path, defaultTheme] of [
  ['/player', 'sticker-pop'],
  ['/streamer', 'default'],
] as const) {
  for (const [themeId, themeLabel] of SEASONAL_THEMES) {
    test(`${path} offers the ${themeLabel} theme and keeps it after a reload`, async ({ page }) => {
      await blockExternalNetwork(page);
      await page.goto(path, { waitUntil: 'domcontentloaded' });

      const html = page.locator('html');
      await expect(html).toHaveAttribute('data-theme', defaultTheme);

      const select = page.locator('#theme-select');
      await expect(select.locator('option')).toHaveText([
        'Default',
        'Sticker Pop',
        'Halloween',
        'Thanksgiving',
        'Christmas',
      ]);

      await select.selectOption(themeId);
      await expect(html).toHaveAttribute('data-theme', themeId);

      // Record the theme the head script set, before ThemeControl's own
      // DOMContentLoaded handler can re-apply it, so a regression in the
      // first-paint script can't hide behind the picker.
      await page.addInitScript(() => {
        document.addEventListener(
          'DOMContentLoaded',
          () => {
            document.documentElement.setAttribute(
              'data-first-paint-theme',
              document.documentElement.dataset.theme ?? '',
            );
          },
          { capture: true, once: true },
        );
      });

      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(html).toHaveAttribute('data-first-paint-theme', themeId);
      await expect(html).toHaveAttribute('data-theme', themeId);
      await expect(select).toHaveValue(themeId);
    });
  }
}

/**
 * The Thanksgiving decorations are pseudo-elements, so only a real page can
 * say whether they render. Leaves are hidden outright when the visitor's
 * system asks for reduced motion (Windows "Animation effects" off, macOS
 * "Reduce motion" on); the turkey stays, standing still.
 */
const decorations = (page: import('@playwright/test').Page, view: string) =>
  page.evaluate((v) => {
    const grid = document.querySelector(`.${v}-wos-main-grid`);
    const turkey = grid ? getComputedStyle(grid, '::after') : null;
    return {
      leavesNear: getComputedStyle(document.body, '::before').content,
      leavesFar: getComputedStyle(document.body, '::after').content,
      turkeyContent: turkey?.content,
      turkeyImage: turkey?.backgroundImage.startsWith('url(') ?? false,
      turkeyAnimation: turkey?.animationName,
    };
  }, view);

for (const view of ['player', 'streamer'] as const) {
  test.describe(`/${view} Thanksgiving decorations`, () => {
    test.beforeEach(async ({ page }) => {
      await blockExternalNetwork(page);
      await page.addInitScript((v) => {
        localStorage.setItem(`wosPlusTheme:${v}`, 'thanksgiving');
      }, view);
    });

    test('shows falling leaves and the walking turkey', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).toHaveAttribute('data-theme', 'thanksgiving');
      expect(await decorations(page, view)).toEqual({
        leavesNear: '""',
        leavesFar: '""',
        turkeyContent: '""',
        turkeyImage: true,
        turkeyAnimation: 'tg-turkey-walk',
      });
    });

    test('drops the leaves when reduced motion is requested', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).toHaveAttribute('data-theme', 'thanksgiving');
      expect(await decorations(page, view)).toEqual({
        leavesNear: 'none',
        leavesFar: 'none',
        turkeyContent: '""',
        turkeyImage: true,
        turkeyAnimation: 'none',
      });
    });
  });
}

/**
 * The Christmas decorations are pseudo-elements too: a string of lights along
 * the top with holly in the corners (on the grid's ::before), a glow layer
 * that hops between alternate bulbs (the grid's ::after), two layers of
 * falling snow (the body's ::before / ::after), and a snowman that slides in
 * from the bottom right (the root's ::before) with a speech bubble (the
 * root's ::after). Under reduced motion the snow is gone, the lights stay lit
 * but still, and the snowman stands quietly in his corner without a bubble.
 */
const christmasDecorations = (page: import('@playwright/test').Page, view: string) =>
  page.evaluate((v) => {
    const grid = document.querySelector(`.${v}-wos-main-grid`);
    const lights = grid ? getComputedStyle(grid, '::before') : null;
    const twinkle = grid ? getComputedStyle(grid, '::after') : null;
    const snowman = getComputedStyle(document.documentElement, '::before');
    const bubble = getComputedStyle(document.documentElement, '::after');
    return {
      snowNear: getComputedStyle(document.body, '::before').content,
      snowFar: getComputedStyle(document.body, '::after').content,
      lightsImage: lights?.backgroundImage.startsWith('url(') ?? false,
      lightsPointerEvents: lights?.pointerEvents,
      twinkle: twinkle?.animationName,
      snowmanContent: snowman.content,
      snowmanImage: snowman.backgroundImage.startsWith('url('),
      snowmanPointerEvents: snowman.pointerEvents,
      snowmanAnimation: snowman.animationName,
      bubbleAnimation: bubble.animationName,
    };
  }, view);

for (const view of ['player', 'streamer'] as const) {
  test.describe(`/${view} Christmas decorations`, () => {
    test.beforeEach(async ({ page }) => {
      await blockExternalNetwork(page);
      await page.addInitScript((v) => {
        localStorage.setItem(`wosPlusTheme:${v}`, 'christmas');
      }, view);
    });

    test('shows falling snow, twinkling lights and the sliding snowman', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas');
      expect(await christmasDecorations(page, view)).toEqual({
        snowNear: '""',
        snowFar: '""',
        lightsImage: true,
        lightsPointerEvents: 'none',
        twinkle: 'xm-twinkle',
        snowmanContent: '""',
        snowmanImage: true,
        snowmanPointerEvents: 'none',
        snowmanAnimation: 'xm-snowman-slide',
        bubbleAnimation: 'xm-snowman-speak',
      });
    });

    test('drops the snow and holds the lights and snowman still when reduced motion is requested', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas');
      expect(await christmasDecorations(page, view)).toEqual({
        snowNear: 'none',
        snowFar: 'none',
        lightsImage: true,
        lightsPointerEvents: 'none',
        twinkle: 'none',
        snowmanContent: '""',
        snowmanImage: true,
        snowmanPointerEvents: 'none',
        snowmanAnimation: 'none',
        bubbleAnimation: 'none',
      });
    });
  });
}

/**
 * Santa peeks out over the snowman's corner when a level is passed: the
 * spectator marks `<html data-level-passed>` for a few seconds, and the
 * Christmas stylesheet animates Santa (the `.level-pass-flourish` element's
 * ::before) and his bubble (its ::after) while the mark is there. The element
 * clips them, so without the mark he waits out of sight.
 */
const santa = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.querySelector('.level-pass-flourish');
    if (!el) return null;
    const figure = getComputedStyle(el, '::before');
    const bubble = getComputedStyle(el, '::after');
    return {
      ariaHidden: el.getAttribute('aria-hidden'),
      clipped: getComputedStyle(el).overflow,
      pointerEvents: getComputedStyle(el).pointerEvents,
      image: figure.backgroundImage.startsWith('url('),
      animation: figure.animationName,
      bubble: bubble.content,
      bubbleAnimation: bubble.animationName,
      bubbleOpacity: bubble.opacity,
    };
  });

for (const view of ['player', 'streamer'] as const) {
  test.describe(`/${view} Christmas Santa`, () => {
    test.beforeEach(async ({ page }) => {
      await blockExternalNetwork(page);
      await page.addInitScript((v) => {
        localStorage.setItem(`wosPlusTheme:${v}`, 'christmas');
      }, view);
    });

    test('stays hidden until a level is passed, then rises with a "Ho ho!"', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas');

      expect(await santa(page)).toEqual({
        ariaHidden: 'true',
        clipped: 'hidden',
        pointerEvents: 'none',
        image: true,
        animation: 'none',
        bubble: '"Ho ho!"',
        bubbleAnimation: 'none',
        // Out of sight at rest: the bubble used to poke up into view on
        // /player while no level had been passed.
        bubbleOpacity: '0',
      });

      await page.evaluate(() => (document.documentElement.dataset.levelPassed = 'true'));
      const shown = await santa(page);
      expect(shown?.animation).toBe('xm-santa-peek');
      expect(shown?.bubbleAnimation).toBe('xm-santa-speak');
    });

    test('fades in place instead of rising when reduced motion is requested', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas');

      await page.evaluate(() => (document.documentElement.dataset.levelPassed = 'true'));
      const shown = await santa(page);
      expect(shown?.animation).toBe('xm-santa-fade');
      expect(shown?.bubbleAnimation).toBe('xm-santa-fade');
    });
  });
}
