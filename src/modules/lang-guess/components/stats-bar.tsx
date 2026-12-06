'use client';

import { LayoutGroup, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import Check from '@/core/components/icons/check';
import Chevron from '@/core/components/icons/chevron';
import Flame from '@/core/components/icons/flame';
import { cn } from '@/core/lib/utils';
import { Link } from '@/i18n/navigation';
import { useStreaks } from '../hooks/use-streaks';
import DailyTimer from './daily-timer';
import Streaks from './streaks';

/** Only the position moves: the closed and open views differ in size. */
const MOVE = { layout: 'position', transition: { duration: 0.35 } } as const;

/**
 * The stats as a bar that opens, where there is no room beside the game.
 * Closed, it sums up the streaks and the time to the next language; opening
 * it moves those two to their place in the full view (shared `layoutId`s),
 * and closing moves them back.
 */
function StatsBar({ className }: { className?: string }) {
  const t = useTranslations('Game');
  const tHowTo = useTranslations('HowToPlayPage');
  const streaks = useStreaks();
  const [open, setOpen] = useState(false);

  return (
    <LayoutGroup>
      <div
        className={cn(
          // Clipped: closing moves the summary back up from below the bar's
          // new edge, never over the search bar under it.
          'overflow-hidden rounded-base border-2 border-border bg-secondary-background px-3 shadow-shadow',
          className,
        )}
      >
        <button
          type='button'
          aria-expanded={open}
          onClick={() => setOpen(o => !o)}
          className='flex min-h-11 w-full items-center justify-center gap-5 py-1.5 font-heading text-sm'
        >
          {open ? (
            t('hide')
          ) : (
            <>
              <span className='sr-only'>{t('show')}</span>
              <motion.span
                layoutId='bar-streaks'
                {...MOVE}
                className='flex flex-col items-center'
              >
                <span className='font-base text-foreground/70 text-xs'>
                  {t('streaks')}
                </span>
                <span className='flex items-center gap-2'>
                  <span
                    className='flex items-center gap-1'
                    title={t('playStreak')}
                  >
                    <Flame className='text-danger' />{' '}
                    {streaks?.play.current ?? 0}
                  </span>
                  <span
                    className='flex items-center gap-1'
                    title={t('winStreak')}
                  >
                    <Check className='text-main' /> {streaks?.win.current ?? 0}
                  </span>
                </span>
              </motion.span>
              <motion.span
                layoutId='bar-timer'
                {...MOVE}
                className='flex flex-col items-center'
              >
                <span className='font-base text-foreground/70 text-xs'>
                  {t('nextLang')}
                </span>
                <DailyTimer bare />
              </motion.span>
            </>
          )}
          <Chevron
            className={cn(
              'shrink-0 transition-transform',
              open && 'rotate-180',
            )}
          />
        </button>
        {open && (
          <div className='flex flex-col items-center gap-5 border-t-2 border-border py-4 text-center'>
            <motion.div layoutId='bar-timer' {...MOVE}>
              <DailyTimer />
            </motion.div>
            <motion.div layoutId='bar-streaks' {...MOVE}>
              <Streaks compact />
            </motion.div>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              <Link
                className='font-heading text-sm underline'
                href='/howtoplay'
              >
                {tHowTo('title')}
              </Link>
            </motion.div>
          </div>
        )}
      </div>
    </LayoutGroup>
  );
}

export default StatsBar;
