import { expect, test } from 'vitest';
import { getUTCDateString } from '@/core/lib/utils';
import type { Language } from '@/core/types';
import { unrecordedGame } from '@/modules/lang-guess/hooks/use-day-save';
import type { LanguageGuess, SavedGuesses } from '@/modules/lang-guess/types';

const miss = (id: string): LanguageGuess => ({
  id,
  name: id,
  matching: { correct: [], partial: [], incorrect: [] },
});

const basque = { id: 'basque', name: 'Euskara' } as Language;

const save = (
  misses: number,
  overrides: Partial<SavedGuesses> = {},
): SavedGuesses => ({
  date: getUTCDateString(),
  targetId: 'basque',
  guesses: Array.from({ length: misses }, (_, i) => miss(`lang${i}`)),
  dailyLang: null,
  ...overrides,
});

test('a game is lost after six attempts', () => {
  expect(unrecordedGame(save(5))).toBeNull();
  expect(unrecordedGame(save(6))).toEqual({
    type: 'daily',
    targetLang: 'basque',
    guesses: 6,
    guessed: false,
  });
});

test('traded hints count as attempts', () => {
  const unlocks = { location: 0, family: 2 };

  expect(unrecordedGame(save(3, { unlocks }))).toBeNull();
  expect(unrecordedGame(save(4, { unlocks }))?.guesses).toBe(6);
  expect(unrecordedGame(save(2, { unlocks, dailyLang: basque }))?.guesses).toBe(
    5,
  );
});
