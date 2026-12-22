'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import Loading from '@/core/components/icons/loading';
import Send from '@/core/components/icons/send';
import { Button } from '@/core/components/ui/button';
import { Input } from '@/core/components/ui/input';
import { cn } from '@/core/lib/utils';
import SignUpHint from '@/modules/auth/components/signup-hint';
import LangImage from '@/modules/lang-data/components/lang-image';
import { useGame } from '../hooks/use-game';
import AttemptsLeft from './attempts-left';
import FailDialog from './fail-dialog';
import GuessesTable from './guesses-table';
import HintUnlocks from './hint-unlocks';
import QueryRes from './query-res';
import RandomLink from './random-link';
import StatsBar from './stats-bar';
import StatsSidebar from './stats-sidebar';
import WinDialog from './win-dialog';

function Game() {
  const [loading, setLoading] = useState(false);
  const [resultClosed, setResultClosed] = useState(false);
  const t = useTranslations('Game');

  const {
    MAX_ATTEMPTS,
    attemptsLeft,
    guesses,
    unlocks,
    unlockHint,
    targetLang,
    queryError,
    setQuery,
    setSelectedLang,
    inputRef,
    handleGuess,
    hasGuessed,
    type,
  } = useGame();

  return (
    <div className='relative flex flex-col items-center gap-4 w-full'>
      {hasGuessed && (
        <WinDialog
          lang={targetLang}
          daily={type === 'daily'}
          onClosed={() => setResultClosed(true)}
        />
      )}
      {!hasGuessed && attemptsLeft <= 0 && (
        <FailDialog lang={targetLang} onClosed={() => setResultClosed(true)} />
      )}
      {resultClosed && <SignUpHint />}
      {attemptsLeft <= 0 || hasGuessed ? (
        <div className='text-foreground/70 flex justify-center items-center gap-2'>
          <p>{type === 'daily' ? t('dailyLang') : t('randomLang')}:</p>
          <LangImage code={targetLang.id} />
          <p>
            {targetLang.name} {targetLang.exonym && `(${targetLang.exonym})`}
          </p>
        </div>
      ) : (
        <>
          <AttemptsLeft left={attemptsLeft} max={MAX_ATTEMPTS} />
          <HintUnlocks
            unlocks={unlocks}
            canUnlock={guesses.length > 0 && attemptsLeft > 1}
            onUnlock={unlockHint}
          />
        </>
      )}
      <div className='relative flex flex-col items-center gap-4 w-full'>
        {type === 'daily' && (
          <StatsSidebar className='hidden min-[1400px]:block' />
        )}

        {/*
         * One grid for the bar and the search, so they share their width and
         * the random button sits over the guess button, as wide as it. From
         * 1400px the sidebar has room beside the board and takes both over.
         */}
        <div className='grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-3'>
          {type === 'daily' && (
            <>
              <StatsBar className='min-[1400px]:hidden' />
              {/* As tall as the closed bar, and stays so when the bar opens. */}
              <RandomLink
                variant='default'
                className='h-13 w-full self-start min-[1400px]:hidden'
              />
            </>
          )}
          <search className='col-span-2 grid grid-cols-subgrid md:h-14'>
            <div className='h-full relative group/langs'>
              <motion.div
                animate={queryError ? { y: [0, -50, -50, 0] } : {}}
                transition={{
                  duration: 4,
                  times: [0, 0.05, 0.95, 1],
                  ease: 'easeInOut',
                }}
                className={cn(
                  'hidden w-[90%] md:w-auto text-xs md:text-base absolute text-danger rounded-base shadow-shadow show-animation md:px-4 h-[80%] place-items-center left-1/2 -translate-x-1/2 z-5 border-2 border-border bg-secondary-background',
                  { grid: !!queryError },
                )}
              >
                <p>{queryError}</p>
              </motion.div>

              <Input
                onChange={e => {
                  setQuery(e.target.value.toLowerCase().trim());
                  setSelectedLang(null);
                }}
                className='relative text-center h-full bg-secondary-background z-10'
                placeholder={t('typeGuess')}
                ref={inputRef}
              />
              <QueryRes
                onSelect={lang => {
                  setSelectedLang(lang);
                  if (
                    document.activeElement &&
                    document.activeElement instanceof HTMLElement
                  ) {
                    document.activeElement.blur();
                  }
                }}
              />
            </div>
            <Button
              className='p-1 md:px-4 md:py-2 md:h-full'
              onClick={async () => {
                setLoading(true);
                await handleGuess();
                setLoading(false);
              }}
              disabled={loading}
            >
              {loading ? <Loading /> : t('guess')}
              <Send />
            </Button>
          </search>
        </div>
        <GuessesTable />
      </div>
    </div>
  );
}
export default Game;
