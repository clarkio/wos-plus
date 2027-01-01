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
  ['new-year', "New Year's"],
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
        "New Year's",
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
 * Santa floats in from the side when a level is passed: the spectator marks
 * `<html data-level-passed>` for a few seconds, and the Christmas stylesheet
 * animates Santa (the `.level-pass-flourish` element's ::before) and his
 * bubble (its ::after) while the mark is there. Without the mark both are
 * invisible and Santa waits off screen.
 */
const santa = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.querySelector('.level-pass-flourish');
    if (!el) return null;
    const figure = getComputedStyle(el, '::before');
    const bubble = getComputedStyle(el, '::after');
    return {
      ariaHidden: el.getAttribute('aria-hidden'),
      pointerEvents: getComputedStyle(el).pointerEvents,
      image: figure.backgroundImage.startsWith('url('),
      figureOpacity: figure.opacity,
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

    test('stays hidden until a level is passed, then floats in with a "Ho ho!"', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'christmas');

      expect(await santa(page)).toEqual({
        ariaHidden: 'true',
        pointerEvents: 'none',
        image: true,
        figureOpacity: '0',
        animation: 'none',
        bubble: '"Ho ho!"',
        bubbleAnimation: 'none',
        // Out of sight at rest: the bubble used to poke up into view on
        // /player while no level had been passed.
        bubbleOpacity: '0',
      });

      await page.evaluate(() => (document.documentElement.dataset.levelPassed = 'true'));
      const shown = await santa(page);
      expect(shown?.animation).toBe('xm-santa-float');
      expect(shown?.bubbleAnimation).toBe('xm-santa-speak');
    });

    test('fades in place instead of floating in when reduced motion is requested', async ({ page }) => {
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

/**
 * The New Year's decorations follow the Christmas layout: a garland of gold
 * and silver stars along the top with a midnight clock in the top-left
 * corner (the grid's ::before), a sparkle layer that hops between alternate
 * stars (the grid's ::after), two layers of falling confetti (the body's
 * ::before / ::after), and a champagne bottle that hops in from the bottom
 * right (the root's ::before) with a "Happy New Year!" bubble (the root's
 * ::after). Under reduced motion the confetti is gone, the stars stay lit but
 * still, and the bottle stands quietly in its corner without a bubble.
 */
const newYearDecorations = (page: import('@playwright/test').Page, view: string) =>
  page.evaluate((v) => {
    const grid = document.querySelector(`.${v}-wos-main-grid`);
    const garland = grid ? getComputedStyle(grid, '::before') : null;
    const sparkle = grid ? getComputedStyle(grid, '::after') : null;
    const bottle = getComputedStyle(document.documentElement, '::before');
    const bubble = getComputedStyle(document.documentElement, '::after');
    return {
      confettiNear: getComputedStyle(document.body, '::before').content,
      confettiFar: getComputedStyle(document.body, '::after').content,
      garlandImage: garland?.backgroundImage.startsWith('url(') ?? false,
      garlandPointerEvents: garland?.pointerEvents,
      sparkle: sparkle?.animationName,
      bottleContent: bottle.content,
      bottleImage: bottle.backgroundImage.startsWith('url('),
      bottlePointerEvents: bottle.pointerEvents,
      bottleAnimation: bottle.animationName,
      bubble: bubble.content,
      bubbleAnimation: bubble.animationName,
    };
  }, view);

for (const view of ['player', 'streamer'] as const) {
  test.describe(`/${view} New Year's decorations`, () => {
    test.beforeEach(async ({ page }) => {
      await blockExternalNetwork(page);
      await page.addInitScript((v) => {
        localStorage.setItem(`wosPlusTheme:${v}`, 'new-year');
      }, view);
    });

    test('shows falling confetti, sparkling stars and the hopping champagne bottle', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).toHaveAttribute('data-theme', 'new-year');
      expect(await newYearDecorations(page, view)).toEqual({
        confettiNear: '""',
        confettiFar: '""',
        garlandImage: true,
        garlandPointerEvents: 'none',
        sparkle: 'ny-sparkle',
        bottleContent: '""',
        bottleImage: true,
        bottlePointerEvents: 'none',
        bottleAnimation: 'ny-bottle-hop',
        bubble: '"Happy New Year!"',
        bubbleAnimation: 'ny-bottle-speak',
      });
    });

    test('drops the confetti and holds the stars and bottle still when reduced motion is requested', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).toHaveAttribute('data-theme', 'new-year');
      expect(await newYearDecorations(page, view)).toEqual({
        confettiNear: 'none',
        confettiFar: 'none',
        garlandImage: true,
        garlandPointerEvents: 'none',
        sparkle: 'none',
        bottleContent: '""',
        bottleImage: true,
        bottlePointerEvents: 'none',
        bottleAnimation: 'none',
        bubble: '"Happy New Year!"',
        bubbleAnimation: 'none',
      });
    });
  });
}

/**
 * Fireworks burst over the bottom-right corner when a level is passed, drawn
 * on the same `.level-pass-flourish` element as the Christmas Santa: the
 * bursts are its ::before and the "Cheers!" bubble its ::after. Without the
 * `<html data-level-passed>` mark both are invisible.
 */
const fireworks = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.querySelector('.level-pass-flourish');
    if (!el) return null;
    const bursts = getComputedStyle(el, '::before');
    const bubble = getComputedStyle(el, '::after');
    return {
      ariaHidden: el.getAttribute('aria-hidden'),
      pointerEvents: getComputedStyle(el).pointerEvents,
      image: bursts.backgroundImage.startsWith('url('),
      burstsOpacity: bursts.opacity,
      animation: bursts.animationName,
      bubble: bubble.content,
      bubbleAnimation: bubble.animationName,
      bubbleOpacity: bubble.opacity,
    };
  });

for (const view of ['player', 'streamer'] as const) {
  test.describe(`/${view} New Year's fireworks`, () => {
    test.beforeEach(async ({ page }) => {
      await blockExternalNetwork(page);
      await page.addInitScript((v) => {
        localStorage.setItem(`wosPlusTheme:${v}`, 'new-year');
      }, view);
    });

    test('stay hidden until a level is passed, then burst with a "Cheers!"', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'new-year');

      expect(await fireworks(page)).toEqual({
        ariaHidden: 'true',
        pointerEvents: 'none',
        image: true,
        burstsOpacity: '0',
        animation: 'none',
        bubble: '"Cheers!"',
        bubbleAnimation: 'none',
        bubbleOpacity: '0',
      });

      await page.evaluate(() => (document.documentElement.dataset.levelPassed = 'true'));
      const shown = await fireworks(page);
      expect(shown?.animation).toBe('ny-fireworks-burst');
      expect(shown?.bubbleAnimation).toBe('ny-cheers-speak');
    });

    test('fade in place instead of bursting when reduced motion is requested', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'new-year');

      await page.evaluate(() => (document.documentElement.dataset.levelPassed = 'true'));
      const shown = await fireworks(page);
      expect(shown?.animation).toBe('ny-fireworks-fade');
      expect(shown?.bubbleAnimation).toBe('ny-fireworks-fade');
    });
  });
}

/**
 * The New Year's clock in the top-left corner tells the viewer's real local
 * time and ticks every second (src/scripts/theme-clock.ts). Its hands are
 * spans inside the `.theme-clock` element, rotated by custom properties the
 * view controller keeps in step with the system clock. Under any other theme
 * the element draws nothing.
 */
const clockHands = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const clock = document.querySelector('.theme-clock');
    if (!clock) return null;
    const rotation = (name: string) => {
      const el = clock.querySelector(`.theme-clock__hand--${name}`);
      return el ? getComputedStyle(el).rotate : null;
    };
    return {
      display: getComputedStyle(clock).display,
      ariaHidden: clock.getAttribute('aria-hidden'),
      pointerEvents: getComputedStyle(clock).pointerEvents,
      hour: rotation('hour'),
      minute: rotation('minute'),
      second: rotation('second'),
    };
  });

for (const view of ['player', 'streamer'] as const) {
  test.describe(`/${view} New Year's clock`, () => {
    test.use({ timezoneId: 'America/New_York' });

    test.beforeEach(async ({ page }) => {
      await blockExternalNetwork(page);
      // 23:59:30 on New Year's Eve, New York time.
      await page.clock.install({ time: new Date('2026-12-31T23:59:30-05:00') });
    });

    test('shows the local time and ticks every second', async ({ page }) => {
      await page.addInitScript((v) => {
        localStorage.setItem(`wosPlusTheme:${v}`, 'new-year');
      }, view);
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'new-year');

      await expect.poll(() => clockHands(page)).toEqual({
        display: 'block',
        ariaHidden: 'true',
        pointerEvents: 'none',
        hour: '359.75deg',
        minute: '357deg',
        second: '180deg',
      });

      await page.clock.runFor(30_000);
      await expect.poll(async () => (await clockHands(page))?.second).toBe('0deg');
      // Midnight: every hand straight up.
      expect(await clockHands(page)).toMatchObject({ hour: '0deg', minute: '0deg' });
    });

    test('is not drawn under another theme', async ({ page }) => {
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      expect((await clockHands(page))?.display).toBe('none');
    });
  });
}

/**
 * Ten seconds before the viewer's local midnight the New Year's theme counts
 * down across the whole screen, then cheers "Happy New Year!"
 * (src/scripts/theme-clock.ts drives the `.theme-countdown` element). Under
 * reduced motion the numbers still change, but fade instead of zooming.
 */
const countdown = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.querySelector('.theme-countdown');
    if (!el) return null;
    const style = getComputedStyle(el);
    return {
      text: el.textContent,
      display: style.display,
      position: style.position,
      pointerEvents: style.pointerEvents,
      ariaHidden: el.getAttribute('aria-hidden'),
      animation: style.animationName,
    };
  });

for (const view of ['player', 'streamer'] as const) {
  test.describe(`/${view} New Year's countdown`, () => {
    test.use({ timezoneId: 'America/New_York' });

    test.beforeEach(async ({ page }) => {
      await blockExternalNetwork(page);
      // 23:59:45 on New Year's Eve, New York time.
      await page.clock.install({ time: new Date('2026-12-31T23:59:45-05:00') });
    });

    const useNewYear = (page: import('@playwright/test').Page) =>
      page.addInitScript((v) => {
        localStorage.setItem(`wosPlusTheme:${v}`, 'new-year');
      }, view);

    test('counts down the last ten seconds full screen, then cheers', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await useNewYear(page);
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'new-year');

      await expect.poll(async () => (await countdown(page))?.display).toBe('none');

      await page.clock.runFor(5_000);
      await expect.poll(() => countdown(page)).toEqual({
        text: '10',
        display: 'flex',
        position: 'fixed',
        pointerEvents: 'none',
        ariaHidden: 'true',
        animation: expect.stringMatching(/^ny-countdown-pop-(odd|even)$/) as unknown as string,
      });

      await page.clock.runFor(9_000);
      await expect.poll(async () => (await countdown(page))?.text).toBe('1');

      await page.clock.runFor(1_000);
      await expect.poll(async () => (await countdown(page))?.text).toBe('Happy New Year!');

      await page.clock.runFor(6_000);
      await expect.poll(async () => (await countdown(page))?.display).toBe('none');
    });

    test('keeps the clock ticking but the overlay hidden at an ordinary midnight', async ({ page }) => {
      await page.clock.install({ time: new Date('2027-01-01T23:59:44-05:00') });
      await useNewYear(page);
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await page.clock.pauseAt(new Date('2027-01-01T23:59:45-05:00'));
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'new-year');
      await expect.poll(async () => (await clockHands(page))?.second).toBe('270deg');

      await page.clock.runFor(5_000);
      await expect.poll(async () => (await clockHands(page))?.second).toBe('300deg');
      expect(await countdown(page)).toMatchObject({ text: '', display: 'none' });

      await page.clock.runFor(10_000);
      await expect.poll(async () => (await clockHands(page))?.second).toBe('0deg');
      expect(await countdown(page)).toMatchObject({ text: '', display: 'none' });
    });

    test('fades the numbers instead of zooming them under reduced motion', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await useNewYear(page);
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });

      await page.clock.runFor(7_000);
      await expect.poll(async () => (await countdown(page))?.text).toBe('8');
      expect((await countdown(page))?.animation).toBe('ny-countdown-fade');
    });

    test('is not shown under another theme', async ({ page }) => {
      await page.goto(`/${view}`, { waitUntil: 'domcontentloaded' });
      await page.clock.runFor(7_000);
      expect((await countdown(page))?.display).toBe('none');
    });
  });
}
