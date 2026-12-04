'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/core/lib/utils';

/** The attempts left as a number and one tile per attempt; red on the last. */
function AttemptsLeft({ left, max }: { left: number; max: number }) {
  const t = useTranslations('Game');
  const last = left === 1;

  return (
    <div className='flex items-center gap-3 rounded-base border-2 border-border bg-secondary-background px-4 py-2 shadow-shadow'>
      <p className='font-heading'>
        {t('attLeft')}:{' '}
        <span className={cn('text-xl tabular-nums', { 'text-danger': last })}>
          {left}
        </span>
      </p>
      <div aria-hidden className='flex gap-1.5'>
        {Array.from({ length: max }, (_, i) => (
          <motion.span
            // Attempts are spent from the left.
            key={i}
            animate={i < max - left ? { scale: 0.75 } : { scale: 1 }}
            className={cn(
              'size-4 rounded-base border-2 border-border transition-colors',
              i < max - left
                ? 'bg-background opacity-40'
                : last
                  ? 'bg-danger'
                  : 'bg-main',
            )}
          />
        ))}
      </div>
    </div>
  );
}

export default AttemptsLeft;
