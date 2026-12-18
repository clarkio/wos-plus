import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { clockHandAngles, startThemeClock } from '../../src/scripts/theme-clock';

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
