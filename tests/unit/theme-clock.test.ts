import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { clockHandAngles, midnightCountdown, startThemeClock } from '../../src/scripts/theme-clock';

/**
 * The New Year's theme's clock shows the viewer's own local time and ticks
 * once a second (specs/game-flow.md § "the New Year's clock tells the real
 * time"). These pin the hand angles for a given time and that the clock
 * keeps up with the system clock.
 */

// Months are 0-based: this is 31 Dec 2026, local time.
const at = (h: number, m: number, s: number, ms = 0) => new Date(2026, 11, 31, h, m, s, ms);

describe('clockHandAngles', () => {
  it('points every hand straight up at midnight', () => {
    expect(clockHandAngles(at(0, 0, 0))).toEqual({ hour: 0, minute: 0, second: 0 });
  });

  it('points every hand straight up at noon too, on a 12-hour face', () => {
    expect(clockHandAngles(at(12, 0, 0))).toEqual({ hour: 0, minute: 0, second: 0 });
  });

  it('puts the hour hand at 3 and the minute hand at 6 for 3:30, with the hour hand half way on', () => {
    expect(clockHandAngles(at(15, 30, 0))).toEqual({ hour: 105, minute: 180, second: 0 });
  });

  it('moves the minute and hour hands a little with every second', () => {
    expect(clockHandAngles(at(23, 59, 30))).toEqual({ hour: 359.75, minute: 357, second: 180 });
  });

  it('ticks the second hand in whole seconds, ignoring milliseconds', () => {
    expect(clockHandAngles(at(10, 10, 10, 999)).second).toBe(60);
  });
});

describe('startThemeClock', () => {
  let face: HTMLElement;
  const hand = (name: string) => face.style.getPropertyValue(`--clock-${name}`);

  beforeEach(() => {
    vi.useFakeTimers();
    face = document.createElement('div');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sets the hands to the current time straight away', () => {
    vi.setSystemTime(at(23, 59, 30));

    const stop = startThemeClock(face);

    expect([hand('hour'), hand('minute'), hand('second')]).toEqual(['359.75deg', '357deg', '180deg']);
    stop();
  });

  it('ticks on each new second, in step with the system clock', () => {
    vi.setSystemTime(at(23, 59, 58, 400));
    const stop = startThemeClock(face);
    expect(hand('second')).toBe('348deg');

    vi.advanceTimersByTime(599);
    expect(hand('second')).toBe('348deg');

    vi.advanceTimersByTime(1);
    expect(hand('second')).toBe('354deg');

    vi.advanceTimersByTime(1000);
    expect([hand('hour'), hand('minute'), hand('second')]).toEqual(['0deg', '0deg', '0deg']);
    stop();
  });

  it('catches up when the system clock jumps', () => {
    vi.setSystemTime(at(9, 0, 0));
    const stop = startThemeClock(face);

    vi.setSystemTime(at(21, 44, 59));
    vi.advanceTimersByTime(1000);

    expect([hand('hour'), hand('minute')]).toEqual(['292.5deg', '270deg']);
    stop();
  });

  it('stops ticking once stopped', () => {
    vi.setSystemTime(at(8, 0, 0));
    const stop = startThemeClock(face);

    stop();
    vi.advanceTimersByTime(5000);

    expect(hand('second')).toBe('0deg');
    expect(vi.getTimerCount()).toBe(0);
  });
});

// specs/game-flow.md § "the New Year's theme counts down to midnight"
describe('midnightCountdown', () => {
  it.each([
    [50, '10'],
    [51, '9'],
    [55, '5'],
    [59, '1'],
  ])('shows the seconds left at 23:59:%i', (s, label) => {
    expect(midnightCountdown(at(23, 59, s, 500))).toBe(label);
  });

  it.each([
    0, 5,
  ])('cheers "Happy New Year!" at 00:00:%i on Jan 1', (s) => {
    expect(midnightCountdown(new Date(2027, 0, 1, 0, 0, s))).toBe('Happy New Year!');
  });

  it.each([
    ['23:59:49', at(23, 59, 49, 999)],
    ['Jan 1 at 00:00:06', new Date(2027, 0, 1, 0, 0, 6)],
    ['Dec 30 at 23:59:50', new Date(2026, 11, 30, 23, 59, 50)],
    ['Dec 31 at 00:00:00', at(0, 0, 0)],
    ['Oct 31 at 23:59:50', new Date(2026, 9, 31, 23, 59, 50)],
    ['Feb 1 at 00:00:00', new Date(2027, 1, 1, 0, 0, 0)],
    ['Jan 1 at 23:59:59', new Date(2027, 0, 1, 23, 59, 59)],
    ['Jan 2 at 00:00:05', new Date(2027, 0, 2, 0, 0, 5)],
    ['23:58:55', at(23, 58, 55)],
    ['12:00:00', at(12, 0, 0)],
    ['11:59:55', at(11, 59, 55)],
  ])('shows nothing at %s', (_label, time) => {
    expect(midnightCountdown(time)).toBeNull();
  });
});

describe('startThemeClock with a countdown', () => {
  let face: HTMLElement;
  let countdown: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    face = document.createElement('div');
    countdown = document.createElement('div');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is empty and inactive until ten seconds before midnight', () => {
    vi.setSystemTime(at(23, 59, 48));
    const stop = startThemeClock(face, countdown);

    expect(countdown.textContent).toBe('');
    expect(countdown.hasAttribute('data-count')).toBe(false);

    vi.advanceTimersByTime(2000);
    expect(countdown.textContent).toBe('10');
    expect(countdown.getAttribute('data-count')).toBe('10');
    stop();
  });

  it('counts down each second, then cheers, then clears', () => {
    vi.setSystemTime(at(23, 59, 57));
    const stop = startThemeClock(face, countdown);
    const seen: string[] = [countdown.textContent];

    for (let i = 0; i < 3; i += 1) {
      vi.advanceTimersByTime(1000);
      seen.push(countdown.textContent);
    }
    expect(seen).toEqual(['3', '2', '1', 'Happy New Year!']);
    expect(countdown.getAttribute('data-count')).toBe('new-year');

    vi.advanceTimersByTime(6000);
    expect(countdown.textContent).toBe('');
    expect(countdown.hasAttribute('data-count')).toBe(false);
    stop();
  });

  it('flips its beat every second, so each number can start its animation afresh', () => {
    vi.setSystemTime(at(23, 59, 52));
    const stop = startThemeClock(face, countdown);
    const first = countdown.getAttribute('data-beat');

    vi.advanceTimersByTime(1000);
    const second = countdown.getAttribute('data-beat');

    expect([first, second].sort()).toEqual(['even', 'odd']);
    stop();
  });
});
