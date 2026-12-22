'use client';

import { ArrowUp } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import Ball from '@/core/components/icons/ball';
import Check from '@/core/components/icons/check';
import Xcancel from '@/core/components/icons/x';
import { cn } from '@/core/lib/utils';
import type { GuessHints as Hints, HintUnlocks } from '../types';

const RELATION = {
  genus: { key: 'hintSameGenus', Icon: Check, tone: 'text-main' },
  family: { key: 'hintSameFamily', Icon: Ball, tone: 'text-amber-400' },
  none: { key: 'hintOtherFamily', Icon: Xcancel, tone: 'text-danger' },
} as const;

const pill =
  'inline-flex items-center gap-1 rounded-base border-2 border-border bg-secondary-background px-1.5 py-0.5 text-xs';

/** A folded guess row's card: its hints and its match counts share it. */
export const FOLDED_CARD =
  'inline-flex h-8 items-center gap-1.5 rounded-base border-2 border-border bg-secondary-background px-1.5 shadow-shadow md:gap-2 md:px-2';

/**
 * The part of the `index`-th guess's hints the player traded for: each hint
 * shows from the guess it was unlocked on.
 */
export function visibleHints(
  hints: Hints | undefined,
  unlocks: HintUnlocks,
  index: number,
): Hints {
  const shows = (from?: number) => from !== undefined && index >= from;

  return {
    ...(shows(unlocks.location) && {
      distanceKm: hints?.distanceKm,
      bearing: hints?.bearing,
    }),
    ...(shows(unlocks.family) && { relation: hints?.relation }),
  };
}

/**
 * Distance and direction to the target, and how related the guess is. A
 * span, so it may sit inside a button (a folded guess row); `card` draws
 * them as that row's cards instead of small pills.
 */
function GuessHints({
  hints,
  className,
  card,
}: {
  hints?: Hints;
  className?: string;
  card?: boolean;
}) {
  const t = useTranslations('Game');
  const format = useFormatter();

  if (!hints || (hints.distanceKm === undefined && !hints.relation)) {
    return null;
  }

  const relation = hints.relation && RELATION[hints.relation];
  const item = card ? cn(FOLDED_CARD, 'font-heading text-sm') : pill;
  const icon = card ? 'size-4' : 'size-3.5';

  return (
    <span
      className={cn('mt-1.5 flex flex-wrap justify-center gap-1', className)}
    >
      {hints.distanceKm !== undefined && (
        <span className={item}>
          {hints.bearing !== undefined && (
            <ArrowUp
              aria-label={t('hintDirection')}
              className={icon}
              strokeWidth={2.5}
              style={{ transform: `rotate(${hints.bearing}deg)` }}
            />
          )}
          {t('hintDistance', { km: format.number(hints.distanceKm) })}
        </span>
      )}
      {relation && (
        <span className={item}>
          <relation.Icon
            className={cn(card ? 'size-4' : 'size-3', relation.tone)}
          />
          {t(relation.key)}
        </span>
      )}
    </span>
  );
}

export default GuessHints;
