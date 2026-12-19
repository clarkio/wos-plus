/**
 * The New Year's theme's clock (specs/game-flow.md § "the New Year's clock
 * tells the real time").
 *
 * The clock face and hands are drawn by wos-theme-new-year.css on the
 * `.theme-clock` element in WosGameView.astro. This module only keeps the
 * hands in step with the viewer's own system clock: it writes each hand's
 * angle to a custom property on that element (`--clock-hour`,
 * `--clock-minute`, `--clock-second`) and does it again at the start of every
 * second. The properties live on the clock element rather than the document
 * root, so a tick restyles the clock and nothing else.
 */

export interface ClockHandAngles {
  /** Degrees clockwise from 12, on a 12-hour face. */
  hour: number;
  minute: number;
  second: number;
}

/**
 * Where each hand points at `now`, in the viewer's local time. The second
 * hand moves in whole seconds; the minute and hour hands creep along with
 * every second so they never jump.
 */
export function clockHandAngles(now: Date): ClockHandAngles {
  const seconds = now.getSeconds();
  const minutes = now.getMinutes() + seconds / 60;
  const hours = (now.getHours() % 12) + minutes / 60;
  return {
    hour: hours * 30,
    minute: minutes * 6,
    second: seconds * 6,
  };
}

/** How long "Happy New Year!" stays up once the countdown reaches midnight. */
const NEW_YEAR_CHEER_SECONDS = 6;

/**
 * What the midnight countdown shows at `now`, in the viewer's local time
 * (specs/game-flow.md § "the New Year's theme counts down to midnight"):
 * "10" … "1" over the last ten seconds of Dec 31, "Happy New Year!"
 * for the first few seconds of Jan 1, and nothing the rest of the time.
 */
export function midnightCountdown(now: Date): string | null {
  const seconds = now.getSeconds();
  const month = now.getMonth();
  const day = now.getDate();
  if (month === 11 && day === 31 && now.getHours() === 23 && now.getMinutes() === 59 && seconds >= 50) {
    return String(60 - seconds);
  }
  if (month === 0 && day === 1 && now.getHours() === 0 && now.getMinutes() === 0 && seconds < NEW_YEAR_CHEER_SECONDS) {
    return 'Happy New Year!';
  }
  return null;
}

/**
 * Shows the countdown on `el`: its text, plus `data-count` ("10" … "1", or
 * "new-year") that turns it on in the theme's stylesheet, and `data-beat`,
 * which flips between "odd" and "even" every second so the stylesheet can
 * switch keyframes and start each number's animation from the beginning.
 */
function showCountdown(el: HTMLElement, now: Date): void {
  const label = midnightCountdown(now);
  if (label === null) {
    if (el.hasAttribute('data-count')) {
      el.textContent = '';
      el.removeAttribute('data-count');
      el.removeAttribute('data-beat');
    }
    return;
  }
  el.textContent = label;
  el.setAttribute('data-count', /^\d+$/.test(label) ? label : 'new-year');
  el.setAttribute('data-beat', now.getSeconds() % 2 === 0 ? 'even' : 'odd');
}

/**
 * Sets `face`'s hands (and `countdown`, when given) to the current time now
 * and at every new second until the returned function is called. Each tick
 * is scheduled for the next whole second of the system clock, so the clock
 * stays in step even after a throttled background tab or a change to the
 * system time.
 */
export function startThemeClock(face: HTMLElement, countdown?: HTMLElement | null): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tick = () => {
    const now = new Date();
    const angles = clockHandAngles(now);
    face.style.setProperty('--clock-hour', `${angles.hour}deg`);
    face.style.setProperty('--clock-minute', `${angles.minute}deg`);
    face.style.setProperty('--clock-second', `${angles.second}deg`);
    if (countdown) showCountdown(countdown, now);
    timer = setTimeout(tick, 1000 - now.getMilliseconds());
  };

  tick();
  return () => {
    clearTimeout(timer);
  };
}
