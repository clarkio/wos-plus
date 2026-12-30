/**
 * Client code for /bot/access, the page that explains how to join the
 * invite-only WoS+ Bot beta.
 *
 * Access is granted by hand: a streamer joins the Discord server, opens the
 * #wos-plus channel and posts a message tagging clarkio, who then adds them to
 * the bot's allowlist. Streamers kept stopping at a refused authorization, or
 * joining Discord without posting, so this page hands them the exact message
 * to paste. The bot's "Bot Access Not Available" page links here with
 * `?user=<login>`, which fills the message in for them.
 */
import { normalizeTwitchLogin } from './twitch-channel';

export const DISCORD_INVITE_URL = 'https://clarkio.com/discord';
export const BOT_AUTH_URL = 'https://wos-plus-bot.onrender.com/auth';

const LOGIN_PLACEHOLDER = '<your Twitch username>';

/**
 * The message a streamer posts in #wos-plus to ask for beta access.
 *
 * The channel is a full `https://` link because Discord leaves a bare
 * `twitch.tv/name` as plain text, which can't be clicked to review the channel.
 */
export function buildAccessRequestMessage(login: string | null): string {
  return (
    "@clarkio Hi! I'd like to try the WoS+ Bot beta on my channel: " +
    `https://twitch.tv/${login ?? LOGIN_PLACEHOLDER}`
  );
}

/** The Twitch login named by `?user=`, or null when absent or malformed. */
export function readRequestedLogin(search: string): string | null {
  return normalizeTwitchLogin(new URLSearchParams(search).get('user'));
}

const COPIED = 'Copied! Paste it in #wos-plus.';
const COPY_FAILED = 'Could not copy. Select the message and copy it yourself.';

/**
 * Wires the username field, the request message and the copy button.
 *
 * The page renders the placeholder message and keeps the copy button
 * `hidden`, so without script (or without the Clipboard API) the streamer can
 * still read and select the message by hand.
 */
export function initAccessRequest(doc: Document, search: string): void {
  const root = doc.querySelector<HTMLElement>('[data-access-request]');
  if (!root) return;

  const input = root.querySelector<HTMLInputElement>('[data-access-login]');
  const message = root.querySelector<HTMLElement>('[data-access-message]');
  const copy = root.querySelector<HTMLButtonElement>('[data-access-copy]');
  const status = root.querySelector<HTMLElement>('[data-access-copy-status]');
  if (!input || !message) return;

  const render = (): void => {
    message.textContent = buildAccessRequestMessage(normalizeTwitchLogin(input.value));
  };

  const requested = readRequestedLogin(search);
  if (requested) input.value = requested;
  render();
  input.addEventListener('input', render);

  const clipboard = doc.defaultView?.navigator.clipboard;
  if (!copy || typeof clipboard?.writeText !== 'function') return;

  copy.hidden = false;
  copy.addEventListener('click', () => {
    const announce = (text: string): void => {
      if (status) status.textContent = text;
    };
    clipboard.writeText(message.textContent ?? '').then(
      () => { announce(COPIED); },
      () => { announce(COPY_FAILED); },
    );
  });
}
