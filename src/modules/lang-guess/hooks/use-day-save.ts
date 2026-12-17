'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useLocalStorage } from 'usehooks-ts';
import { getUTCDateString } from '@/core/lib/utils';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { addGameHistory } from '../actions';
import type { GuessHistoryReq, HintUnlocks, SavedGuesses } from '../types';

export const MAX_ATTEMPTS = 6;

/** Attempts used: the wrong guesses plus the hints traded for one each. */
export const spentAttempts = (guesses: unknown[], unlocks: HintUnlocks = {}) =>
  guesses.length + Object.keys(unlocks).length;

export const EMPTY_SAVE: SavedGuesses = {
  date: 'invalid',
  targetId: null,
  guesses: [],
  dailyLang: null,
};

/** Today's daily game as this browser keeps it. */
export function useDaySave() {
  return useLocalStorage<SavedGuesses>('day-save', EMPTY_SAVE);
}

/**
 * The history entry of a save, or null while there is nothing to import: no
 * finished game of today, or one already in a history. The winning guess is
 * not among the saved guesses, so a win counts one more.
 */
export function unrecordedGame(save: SavedGuesses): GuessHistoryReq | null {
  const won = save.dailyLang !== null;
  const spent = spentAttempts(save.guesses, save.unlocks);
  const finished = won || spent >= MAX_ATTEMPTS;

  if (
    save.recorded ||
    !finished ||
    !save.targetId ||
    save.date !== getUTCDateString()
  ) {
    return null;
  }

  return {
    type: 'daily',
    targetLang: save.targetId,
    guesses: spent + (won ? 1 : 0),
    guessed: won,
  };
}

/**
 * Adds today's daily game to the history of whoever signs in, when it was
 * played signed out. Runs once per signed in user: on a page load with a
 * session, and after any sign-in or sign-up (the layout re-renders with the
 * new session). A failure is retried on the next load.
 */
export function useDaySaveSync() {
  const { user } = useAuth();
  const [save, setSave] = useDaySave();
  const t = useTranslations('Game');
  const checkedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!user) {
      checkedFor.current = null;
      return;
    }

    if (checkedFor.current === user.id) {
      return;
    }

    checkedFor.current = user.id;

    const game = unrecordedGame(save);

    if (!game) {
      return;
    }

    addGameHistory(game)
      .then(res => {
        if (!res.success) {
          return;
        }

        setSave(prev => ({ ...prev, recorded: true }));
        toast.success(t('historyImported'));
      })
      .catch(() => {});
  }, [save, setSave, t, user]);
}
