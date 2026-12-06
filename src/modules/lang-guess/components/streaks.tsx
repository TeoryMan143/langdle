'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import Flame from '@/core/components/icons/flame';
import { cn } from '@/core/lib/utils';
import { useStreaks } from '../hooks/use-streaks';
import type { Streak } from '../types';

/** A streak this long or more catches fire, one level per threshold. */
const FIRE_LEVELS = [10, 20, 50, 100];
// At most two flames a side, so a counter still fits a phone: higher levels
// burn bigger, faster and on hotter tiles instead.
const FLAMES = [0, 1, 2, 2, 2];
const FLAME_SIZES = ['', 'text-xl', 'text-2xl', 'text-3xl', 'text-4xl'];
// Compact (the sidebar, 160px): one flame a side, a size smaller.
const COMPACT_FLAME_SIZES = ['', 'text-base', 'text-lg', 'text-xl', 'text-2xl'];
const TILE_COLORS = [
  'bg-secondary-background',
  'bg-secondary-background',
  'bg-secondary-background',
  'bg-amber-400',
  'bg-danger',
];
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** The play and win streaks of the daily game, rolling up when shown. */
function Streaks({
  className,
  compact,
}: {
  className?: string;
  compact?: boolean;
}) {
  const streaks = useStreaks();
  const t = useTranslations('Game');

  return (
    <div
      className={cn(
        'flex flex-wrap justify-center gap-x-6 gap-y-3 md:gap-x-10',
        className,
      )}
    >
      <StreakCounter
        label={t('playStreak')}
        streak={streaks?.play}
        compact={compact}
      />
      <StreakCounter
        label={t('winStreak')}
        streak={streaks?.win}
        compact={compact}
      />
    </div>
  );
}

function StreakCounter({
  label,
  streak,
  compact,
}: {
  label: string;
  streak?: Streak;
  compact?: boolean;
}) {
  const t = useTranslations('Game');
  const value = streak?.current ?? 0;
  const level = FIRE_LEVELS.filter(min => value >= min).length;
  // Keyed from the right, so the units wheel stays the units wheel at 9 → 10.
  const digits = [...String(value)].map(Number).reverse();

  return (
    <div className='flex flex-col items-center gap-1'>
      <p className='font-heading text-sm'>{label}</p>
      <div className='flex items-center gap-1'>
        <Flames level={level} compact={compact} />
        <span className='sr-only'>{value}</span>
        <div
          aria-hidden
          className='flex flex-row-reverse gap-0.5 font-heading text-3xl tabular-nums'
        >
          {digits.map((digit, place) => (
            <span
              key={place}
              className={cn(
                'rounded-base border-2 border-border px-1 py-0.5 shadow-shadow',
                TILE_COLORS[level],
              )}
            >
              <span className='block h-[1em] overflow-hidden leading-none'>
                <motion.span
                  className='flex flex-col'
                  initial={{ y: '0em' }}
                  animate={{ y: `${-digit}em` }}
                  // Higher places turn slower, like a mechanical counter.
                  transition={{ duration: 0.8 + place * 0.4, ease: 'easeOut' }}
                >
                  {DIGITS.map(d => (
                    <span key={d} className='h-[1em] text-center'>
                      {d}
                    </span>
                  ))}
                </motion.span>
              </span>
            </span>
          ))}
        </div>
        <Flames level={level} compact={compact} />
      </div>
      {streak && (
        <p className='text-foreground/70 text-xs'>
          {t('bestStreak', { best: streak.best })}
        </p>
      )}
    </div>
  );
}

function Flames({ level, compact }: { level: number; compact?: boolean }) {
  if (!level) {
    return null;
  }

  return (
    <span
      aria-hidden
      className={cn(
        'flex text-danger',
        (compact ? COMPACT_FLAME_SIZES : FLAME_SIZES)[level],
      )}
    >
      {Array.from({ length: compact ? 1 : FLAMES[level] }, (_, i) => (
        <motion.span
          key={i}
          className='-mx-1 inline-block origin-bottom'
          animate={{ scaleY: [1, 1.25, 0.95, 1], rotate: [-6, 6, -3, -6] }}
          transition={{
            duration: 0.9 - level * 0.1,
            repeat: Number.POSITIVE_INFINITY,
            delay: i * 0.15,
          }}
        >
          <Flame />
        </motion.span>
      ))}
    </span>
  );
}

export default Streaks;
