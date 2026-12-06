'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import DailyTimer from './daily-timer';
import RandomLink from './random-link';
import Streaks from './streaks';

/** The sidebar's content: the timer, the streaks and the ways out. */
function GameStats() {
  const t = useTranslations('Game');
  const tHowTo = useTranslations('HowToPlayPage');

  return (
    <div className='flex flex-col items-center gap-5 text-center'>
      <DailyTimer />
      <Streaks compact />
      <RandomLink
        label={t('guessRandom')}
        // The sidebar is narrow: the label wraps instead of overflowing.
        className='h-auto w-full whitespace-normal py-2 text-sm md:text-sm'
      />
      <Link className='font-heading text-sm underline' href='/howtoplay'>
        {tHowTo('title')}
      </Link>
    </div>
  );
}

export default GameStats;
