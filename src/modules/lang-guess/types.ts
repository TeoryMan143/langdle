import type { InferSelectModel } from 'drizzle-orm';
import type { z } from 'zod';
import type { gameHistoryTable } from '@/core/database/relational/tables';
import type { LangFeatures, Language } from '@/core/types';
import type { guessHistoryReqSchema } from './schemas/guess-history';

/**
 * How a guess is related to the target: same branch (genus), same family
 * only, or another family.
 */
export const guessRelations = ['genus', 'family', 'none'] as const;

export type GuessRelation = (typeof guessRelations)[number];

/**
 * Clues from where the two languages are spoken and how they are related.
 * Each one is left out when either language lacks the data behind it.
 */
export type GuessHints = {
  /** Great-circle distance from the guess to the target, in km. */
  distanceKm?: number;
  /** Direction from the guess towards the target, degrees clockwise from north. */
  bearing?: number;
  relation?: GuessRelation;
};

/** The hints a player trades one attempt each for. */
export type HintKind = 'location' | 'family';

/**
 * The hints traded for so far, each with the index of the first guess it
 * shows on: the latest guess when it was traded, and every guess after it.
 */
export type HintUnlocks = Partial<Record<HintKind, number>>;

/** How the features of a guess compare with the ones of the target language. */
export type LanguageMatching = {
  correct: LangFeatures[];
  incorrect: LangFeatures[];
  partial: LangFeatures[];
  hints?: GuessHints;
};

export type LanguageGuess = {
  id: string;
  name: string;
  exonym?: string;
  matching: LanguageMatching;
};

export type GameHistory = InferSelectModel<typeof gameHistoryTable>;

/** Consecutive days of daily games: `current` is 0 once a day is missed. */
export type Streak = { current: number; best: number };

/** `play` counts days with a finished daily game, `win` days it was won. */
export type Streaks = { play: Streak; win: Streak };

export type GuessHistoryReq = z.infer<typeof guessHistoryReqSchema>;

/** `GET /api/guess/:id` answers the target itself when the guess is right. */
export type GuessResult = { guessed: Language } | LanguageMatching;

/**
 * Progress of today's daily game, kept in `localStorage` (`day-save`).
 * `targetId` ties it to the language it was played against: the cron that
 * rolls the daily language does not fire at 00:00 UTC sharp, so a save dated
 * today can belong to yesterday's language. `gameId` keeps a resumed game's
 * logs together (saves from before it have none and get a new one).
 * `recorded` is set once the finished game is in a user's history, so a game
 * played signed out is imported on sign-in exactly once. `unlocks` are the
 * hints traded for an attempt (none in saves from before them).
 */
export type SavedGuesses = {
  date: string;
  targetId: string | null;
  gameId?: string;
  guesses: LanguageGuess[];
  unlocks?: HintUnlocks;
  dailyLang: Language | null;
  recorded?: boolean;
};
