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
 * the top with holly in the corners (on the grid's ::before), two glow layers
 * that make alternate bulbs twinkle (the grid's ::after and the root's
 * ::after), and two layers of falling snow (the body's ::before / ::after).
 * Under reduced motion the snow is gone and the lights stay lit but still.
 */
const christmasDecorations = (page: import('@playwright/test').Page, view: string) =>
  page.evaluate((v) => {
    const grid = document.querySelector(`.${v}-wos-main-grid`);
    const lights = grid ? getComputedStyle(grid, '::before') : null;
    const twinkleA = grid ? getComputedStyle(grid, '::after') : null;
    const twinkleB = getComputedStyle(document.documentElement, '::after');
    return {
      snowNear: getComputedStyle(document.body, '::before').content,
      snowFar: getComputedStyle(document.body, '::after').content,
      lightsImage: lights?.backgroundImage.startsWith('url(') ?? false,
      lightsPointerEvents: lights?.pointerEvents,
      twinkleA: twinkleA?.animationName,
      twinkleB: twinkleB.animationName,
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

    test('shows falling snow and twinkling lights', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas');
      expect(await christmasDecorations(page, view)).toEqual({
        snowNear: '""',
        snowFar: '""',
        lightsImage: true,
        lightsPointerEvents: 'none',
        twinkleA: 'xm-twinkle',
        twinkleB: 'xm-twinkle',
      });
    });

    test('drops the snow and holds the lights still when reduced motion is requested', async ({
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
        twinkleA: 'none',
        twinkleB: 'none',
      });
    });
  });
}
