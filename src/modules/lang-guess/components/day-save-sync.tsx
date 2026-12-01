'use client';

import { useDaySaveSync } from '../hooks/use-day-save';

/** Imports a daily game played signed out into the history on sign-in. */
export default function DaySaveSync() {
  useDaySaveSync();
  return null;
}
