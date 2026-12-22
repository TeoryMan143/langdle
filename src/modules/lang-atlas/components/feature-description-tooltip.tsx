'use client';

import { useTranslations } from 'next-intl';
import { Tooltip, TooltipContent } from '@/core/components/ui/tooltip';
import type { LangFeatures } from '@/core/types';
import type { FeatureTooltipHandle } from '../types';

/**
 * One feature description tooltip for every chip of the atlas. The chips are
 * detached `TooltipTrigger`s sharing `handle` and passing their feature as
 * `payload`, so the page holds a single tooltip instead of one per chip.
 *
 * Render it and the chips inside one `TooltipProvider`: the triggers read
 * their open delay from it.
 */
function FeatureDescriptionTooltip({
  handle,
}: {
  handle: FeatureTooltipHandle;
}) {
  const t = useTranslations('Features.description');

  return (
    <Tooltip handle={handle}>
      {({ payload }) =>
        payload ? (
          <TooltipContent className='bg-secondary-background'>
            {t(payload as LangFeatures)}
          </TooltipContent>
        ) : null
      }
    </Tooltip>
  );
}

export default FeatureDescriptionTooltip;
