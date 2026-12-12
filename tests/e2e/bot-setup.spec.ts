import { test, expect } from '@playwright/test';
import { blockExternalNetwork } from './e2e-harness';

/**
 * Post-authorization chatbot setup instructions (issue #178).
 *
 * `/bot/setup` is the page the bot service redirects to after a streamer
 * authorizes WoS+ Bot, so the instructions a streamer needs at that moment
 * must actually be on it, in order. The bot needs moderator permissions
 * before it will answer commands, including the `!ping` setup check.
 */

test('/bot/setup lists the post-authorization steps', async ({ page }) => {
  await blockExternalNetwork(page);
  const response = await page.goto('/bot/setup', { waitUntil: 'domcontentloaded' });
  expect(response?.status()).toBe(200);

  const steps = page.locator('[data-setup-steps] li.sp-setup-item');
  // Keep the rendered count aligned with the hero's "Four short steps".
  await expect(steps).toHaveCount(4);
  await expect(steps.nth(0).locator('code')).toHaveText('/mod WoSPlusBot');
  await expect(steps.nth(1).getByText('!ping', { exact: true })).toBeVisible();
  await expect(steps.nth(2).getByRole('heading')).toContainText('mirror link');
  await expect(steps.nth(3)).toContainText('!mirror set');
});

test('/bot links to the setup instructions', async ({ page }) => {
  await blockExternalNetwork(page);
  await page.goto('/bot', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('a[href="/bot/setup"]').first()).toBeVisible();
});
