'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useLocalStorage } from 'usehooks-ts';
import Chevron from '@/core/components/icons/chevron';
import Flame from '@/core/components/icons/flame';
import { Button } from '@/core/components/ui/button';
import { cn } from '@/core/lib/utils';
import GameStats from './game-stats';
import RandomLink from './random-link';

/**
 * The stats beside the game from 1400px. It sits outside the game
 * column (`left-full` of a `relative` parent), so the board stays centred,
 * and follows the scroll. Hidden to a tab on request, remembered per browser.
 */
function StatsSidebar({ className }: { className?: string }) {
  const t = useTranslations('Game');
  const [open, setOpen] = useLocalStorage('stats-sidebar-open', true, {
    initializeWithValue: false,
  });

  return (
    <aside className={cn('absolute inset-y-0 left-full ml-3 w-56', className)}>
      <div className='sticky top-4'>
        <AnimatePresence initial={false} mode='wait'>
          {open ? (
            <motion.div
              key='panel'
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              className='rounded-base border-2 border-border bg-secondary-background px-2 pt-1 pb-4 shadow-shadow'
            >
              <div className='flex justify-end'>
                <Button
                  size='icon-xs'
                  variant='neutral'
                  aria-label={t('hideStats')}
                  aria-expanded
                  onClick={() => setOpen(false)}
                >
                  <Chevron className='-rotate-90' />
                </Button>
              </div>
              <GameStats />
            </motion.div>
          ) : (
            <motion.div
              key='tab'
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
            >
              <div className='flex flex-col items-start gap-3 w-19'>
                <Button
                  variant='neutral'
                  aria-label={t('showStats')}
                  aria-expanded={false}
                  onClick={() => setOpen(true)}
                  className='h-14'
                >
                  <Chevron className='rotate-90' />
                  <Flame className='text-danger' />
                </Button>
                {/* The random game stays one click away with the panel hidden. */}
                <RandomLink className='w-full' />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}

export default StatsSidebar;
