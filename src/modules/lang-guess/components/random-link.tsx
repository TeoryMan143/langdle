'use client';

import { useTranslations } from 'next-intl';
import Random from '@/core/components/icons/random';
import { Button } from '@/core/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/core/components/ui/tooltip';
import { cn } from '@/core/lib/utils';
import { usePathname, useRouter } from '@/i18n/navigation';

/** The random game button: an icon, or a labelled button with `label`. */
function RandomLink({
  label,
  className,
  variant = 'noShadow',
}: {
  label?: string;
  className?: string;
  /** `default` has the pressable shadow, like the game's guess button. */
  variant?: 'noShadow' | 'default';
}) {
  const router = useRouter();
  const path = usePathname();
  const t = useTranslations('Game');

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipContent>
          <p className='text-lg'>{t('guessRandom')}</p>
        </TooltipContent>
        <TooltipTrigger
          render={
            <Button
              onClick={() => {
                if (path !== '/random') {
                  router.push('/random');
                } else {
                  window.location.reload();
                }
              }}
              variant={variant}
              className={cn('text-xs md:text-base', className)}
            />
          }
        >
          <Random />
          {label}
        </TooltipTrigger>
      </Tooltip>
    </TooltipProvider>
  );
}

export default RandomLink;
