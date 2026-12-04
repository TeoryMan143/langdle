import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getUTCDateString() {
  const now = new Date();
  return now.toISOString().split('T')[0];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The current and the longest run of consecutive days among `dates`
 * (`yyyy-mm-dd`, any order, repeats ignored). The current run is still alive
 * when its last day is `today` or the day before: today may not be played yet.
 */
export function dayStreak(dates: string[], today = getUTCDateString()) {
  const days = [...new Set(dates)]
    .map(date => Date.parse(date) / DAY_MS)
    .sort((a, b) => a - b);

  let run = 0;
  let best = 0;

  days.forEach((day, i) => {
    run = i > 0 && day - days[i - 1] === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });

  const last = days.at(-1);
  const alive = last !== undefined && Date.parse(today) / DAY_MS - last <= 1;

  return { current: alive ? run : 0, best };
}

export function getRandomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function pickRandom<T>(items: readonly T[]): T {
  return items[getRandomInt(0, items.length - 1)];
}

/**
 * A random 32 hex characters id. `crypto.randomUUID` only exists on https and
 * localhost pages; `getRandomValues` works everywhere.
 */
export function randomId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Normalizes anything thrown into a message usable as an `ActionResult` error.
 */
export function getErrorMessage(error: unknown, fallback = 'unknown') {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  return fallback;
}
