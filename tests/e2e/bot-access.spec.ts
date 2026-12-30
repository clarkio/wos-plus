import { test, expect } from '@playwright/test';
import { blockExternalNetwork } from './e2e-harness';

/**
 * WoS+ Bot is an invite-only beta. Streamers kept authorizing, hitting
 * "Bot Access Not Available", and stopping there, because nothing before the
 * Twitch prompt said approval was needed. These tests pin that /bot says so
 * before its authorization button, and that /bot/access gives the steps and
 * the request message the bot's refusal page links to.
 *
 * Spec: specs/bot-access.md.
 */

test('/bot states the beta requirement before the authorization button', async ({ page }) => {
  await blockExternalNetwork(page);
  await page.goto('/bot', { waitUntil: 'domcontentloaded' });

  const notice = page.locator('[data-beta-notice]');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('#wos-plus');

  // The notice comes before the first link into the Twitch authorization flow.
  const precedesAuth = await page.evaluate(() => {
    const noticeEl = document.querySelector('[data-beta-notice]');
    const authLink = document.querySelector('a[href*="/auth"]');
    if (!noticeEl || !authLink) return false;
    return Boolean(
      noticeEl.compareDocumentPosition(authLink) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
  expect(precedesAuth).toBe(true);

  await expect(page.locator('a[href="/bot/access"]').first()).toBeVisible();
});

test('/bot/access lists the steps and pre-fills the request from ?user=', async ({ page }) => {
  await blockExternalNetwork(page);
  const response = await page.goto('/bot/access?user=SomeStreamer', {
    waitUntil: 'domcontentloaded',
  });
  expect(response?.status()).toBe(200);

  const steps = page.locator('[data-access-steps]');
  await expect(steps.locator('li.sp-setup-item')).toHaveCount(4);
  await expect(page.locator('a[data-discord-invite]')).toHaveAttribute(
    'href',
    'https://clarkio.com/discord',
  );
  await expect(steps).toContainText('#wos-plus');
  // Joining alone was where many streamers stopped, so the page says so.
  await expect(steps).toContainText('alone doesn’t send a request');
  await expect(steps).toContainText('pick clarkio from');

  await expect(page.locator('[data-access-login]')).toHaveValue('somestreamer');
  await expect(page.locator('[data-access-message]')).toContainText('@clarkio');
  await expect(page.locator('[data-access-message]')).toContainText(
    'https://twitch.tv/somestreamer',
  );
});

test('/bot/setup points a refused streamer to /bot/access', async ({ page }) => {
  await blockExternalNetwork(page);
  await page.goto('/bot/setup', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('[data-setup-steps] a[href="/bot/access"]')).toBeVisible();
});
