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

/**
 * Sets `face`'s hands to the current time now and at every new second until
 * the returned function is called. Each tick is scheduled for the next whole
 * second of the system clock, so the clock stays in step even after a
 * throttled background tab or a change to the system time.
 */
export function startThemeClock(face: HTMLElement): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const tick = () => {
    const now = new Date();
    const angles = clockHandAngles(now);
    face.style.setProperty('--clock-hour', `${angles.hour}deg`);
    face.style.setProperty('--clock-minute', `${angles.minute}deg`);
    face.style.setProperty('--clock-second', `${angles.second}deg`);
    timer = setTimeout(tick, 1000 - now.getMilliseconds());
  };

  tick();
  return () => {
    clearTimeout(timer);
  };
}
