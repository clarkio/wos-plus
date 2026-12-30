import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  BOT_AUTH_URL,
  DISCORD_INVITE_URL,
  buildAccessRequestMessage,
  initAccessRequest,
  readRequestedLogin,
} from '@scripts/bot-access';

/**
 * /bot/access tells a streamer how to ask for the invite-only beta, and
 * hands them the request message to paste into the #wos-plus Discord channel.
 * The bot's "Bot Access Not Available" page links here with `?user=<login>`
 * so the message arrives already filled in.
 *
 * Spec: specs/bot-access.md.
 */

describe('bot access constants', () => {
  it('points at the Discord invite and the bot authorization URL', () => {
    expect(DISCORD_INVITE_URL).toBe('https://clarkio.com/discord');
    expect(BOT_AUTH_URL).toBe('https://wos-plus-bot.onrender.com/auth');
  });
});

describe('buildAccessRequestMessage', () => {
  it('tags clarkio and names the channel when the login is known', () => {
    const message = buildAccessRequestMessage('somestreamer');
    expect(message.startsWith('@clarkio ')).toBe(true);
    expect(message).toContain('WoS+ Bot beta');
    expect(message).toContain('twitch.tv/somestreamer');
  });

  // Discord only turns text into a link when it starts with http(s)://. A bare
  // `twitch.tv/name` shows as plain text, which the maintainer can't click.
  it('writes the channel as a full link, so Discord makes it clickable', () => {
    const message = buildAccessRequestMessage('some_streamer');
    expect(message.endsWith(' https://twitch.tv/some_streamer')).toBe(true);
  });

  it('keeps the full link when the streamer fills in the placeholder by hand', () => {
    expect(
      buildAccessRequestMessage(null).endsWith(' https://twitch.tv/<your Twitch username>'),
    ).toBe(true);
  });

  it('leaves a visible placeholder when the login is not known yet', () => {
    const message = buildAccessRequestMessage(null);
    expect(message.startsWith('@clarkio ')).toBe(true);
    expect(message).toContain('twitch.tv/<your Twitch username>');
  });
});

describe('readRequestedLogin', () => {
  it('reads and normalizes the user query parameter', () => {
    expect(readRequestedLogin('?user=SomeStreamer')).toBe('somestreamer');
  });

  it('returns null when the parameter is missing', () => {
    expect(readRequestedLogin('')).toBeNull();
    expect(readRequestedLogin('?other=1')).toBeNull();
  });

  it('returns null for a value that is not a Twitch login', () => {
    expect(readRequestedLogin('?user=%3Cscript%3E')).toBeNull();
    expect(readRequestedLogin(`?user=${'a'.repeat(51)}`)).toBeNull();
  });
});

function renderFixture(): HTMLElement {
  document.body.innerHTML = `
    <section data-access-request>
      <label for="access-login">Your Twitch username</label>
      <input id="access-login" data-access-login />
      <pre data-access-message>${buildAccessRequestMessage(null)}</pre>
      <button type="button" data-access-copy hidden>Copy message</button>
      <p data-access-copy-status role="status"></p>
    </section>`;
  return document.querySelector<HTMLElement>('[data-access-request]')!;
}

describe('initAccessRequest', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  const messageText = () =>
    document.querySelector('[data-access-message]')!.textContent;
  const loginInput = () =>
    document.querySelector<HTMLInputElement>('[data-access-login]')!;
  const copyButton = () =>
    document.querySelector<HTMLButtonElement>('[data-access-copy]')!;
  const status = () =>
    document.querySelector('[data-access-copy-status]')!.textContent;

  it('does nothing when the page has no request section', () => {
    document.body.innerHTML = '<p>nothing here</p>';
    expect(() => { initAccessRequest(document, ''); }).not.toThrow();
  });

  it('does nothing when the request section is missing its message', () => {
    document.body.innerHTML =
      '<section data-access-request><input data-access-login /></section>';
    initAccessRequest(document, '?user=somestreamer');
    expect(loginInput().value).toBe('');
  });

  it('still copies when the page has no status line to announce in', async () => {
    renderFixture();
    document.querySelector('[data-access-copy-status]')!.remove();
    initAccessRequest(document, '');
    copyButton().click();
    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledOnce();
    });
  });

  it('pre-fills the username and message from the query string', () => {
    renderFixture();
    initAccessRequest(document, '?user=SomeStreamer');
    expect(loginInput().value).toBe('somestreamer');
    expect(messageText()).toBe(buildAccessRequestMessage('somestreamer'));
  });

  it('keeps the placeholder message when the query string has no user', () => {
    renderFixture();
    initAccessRequest(document, '');
    expect(loginInput().value).toBe('');
    expect(messageText()).toBe(buildAccessRequestMessage(null));
  });

  it('updates the message as the streamer types their username', () => {
    renderFixture();
    initAccessRequest(document, '');
    loginInput().value = 'NewStreamer';
    loginInput().dispatchEvent(new Event('input'));
    expect(messageText()).toBe(buildAccessRequestMessage('newstreamer'));

    loginInput().value = 'not valid!';
    loginInput().dispatchEvent(new Event('input'));
    expect(messageText()).toBe(buildAccessRequestMessage(null));
  });

  it('reveals the copy button only when the Clipboard API is available', () => {
    renderFixture();
    initAccessRequest(document, '');
    expect(copyButton().hidden).toBe(false);

    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    renderFixture();
    initAccessRequest(document, '');
    expect(copyButton().hidden).toBe(true);
  });

  it('copies the current message and announces it', async () => {
    renderFixture();
    initAccessRequest(document, '?user=somestreamer');
    copyButton().click();
    await vi.waitFor(() => { expect(status()).toBe('Copied! Paste it in #wos-plus.'); });
    expect(writeText).toHaveBeenCalledWith(buildAccessRequestMessage('somestreamer'));
  });

  it('tells the streamer to copy by hand when the clipboard write fails', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'));
    renderFixture();
    initAccessRequest(document, '');
    copyButton().click();
    await vi.waitFor(() =>
      { expect(status()).toBe('Could not copy. Select the message and copy it yourself.'); },
    );
  });
});
