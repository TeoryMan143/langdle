'use client';

import { MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import Ball from '@/core/components/icons/ball';
import Check from '@/core/components/icons/check';
import { Button } from '@/core/components/ui/button';
import { cn } from '@/core/lib/utils';
import type { HintKind, HintUnlocks as Unlocks } from '../types';

const HINTS = [
  { kind: 'location', key: 'unlockLocation', Icon: MapPin },
  { kind: 'family', key: 'unlockFamily', Icon: Ball },
] as const;

/**
 * Trades one attempt for the location or the family hint, each shown from the
 * latest guess on. A claimed hint stays in place, pressed in and checked, so
 * nothing around it moves.
 */
function HintUnlocks({
  unlocks,
  canUnlock,
  onUnlock,
}: {
  unlocks: Unlocks;
  /** There is a guess to show a hint on, and more than one attempt left. */
  canUnlock: boolean;
  onUnlock: (kind: HintKind) => void;
}) {
  const t = useTranslations('Game');

  return (
    <div className='flex flex-col items-center gap-2'>
      <div className='flex flex-wrap justify-center gap-2'>
        {HINTS.map(({ kind, key, Icon }) => {
          const claimed = kind in unlocks;

          return (
            <motion.span
              key={kind}
              // Pops once when claimed, not when a claimed game is resumed.
              initial={false}
              animate={claimed ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={{ duration: 0.35 }}
            >
              <Button
                variant={claimed ? 'noShadow' : 'neutral'}
                size='sm'
                disabled={claimed || !canUnlock}
                onClick={() => onUnlock(kind)}
                className={cn(
                  claimed &&
                    'translate-x-boxShadowX translate-y-boxShadowY disabled:opacity-100',
                )}
              >
                {claimed ? <Check /> : <Icon />}
                {t(key)}
                {claimed && (
                  <span className='sr-only'> ({t('hintClaimed')})</span>
                )}
              </Button>
            </motion.span>
          );
        })}
      </div>
      <p className='text-foreground/70 text-center text-xs'>
        {t('unlockCost')}
      </p>
    </div>
  );
}

export default HintUnlocks;
