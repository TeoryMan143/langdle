'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useMediaQuery } from 'usehooks-ts';
import Ball from '@/core/components/icons/ball';
import Check from '@/core/components/icons/check';
import Chevron from '@/core/components/icons/chevron';
import Xcancel from '@/core/components/icons/x';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/core/components/ui/table';
import { cn } from '@/core/lib/utils';
import LangImage from '@/modules/lang-data/components/lang-image';
import { useGame } from '../hooks/use-game';
import type { GuessHints as GuessHintsData, LanguageGuess } from '../types';
import Feature from './feature';
import GuessHints, { FOLDED_CARD, visibleHints } from './guess-hints';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

function GuessesTable() {
  const t = useTranslations('Game');

  const { guesses, unlocks } = useGame();

  return (
    <Table>
      <TableHeader className='bg-main md:text-lg md:h-28'>
        <TableRow>
          <TableHead className='md:w-36 text-center font-heading relative after:h-[80%] after:w-0.5 after:bg-soft-det after:absolute after:right-0 after:top-1/2 after:-translate-y-1/2'>
            {t('lang')}
          </TableHead>
          <TableHead className='font-heading text-center'>
            {t('features')}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className='bg-background'>
        {guesses.length === 0 && (
          <TableRow>
            <TableCell> </TableCell>
            <TableCell className='text-center'>{t('firstGuess')}</TableCell>
          </TableRow>
        )}
        {guesses.map((guess, i) => (
          <GuessRow
            key={guess.id}
            guess={guess}
            hints={visibleHints(guess.matching.hints, unlocks, i)}
            latest={i === guesses.length - 1}
          />
        ))}
      </TableBody>
    </Table>
  );
}

/**
 * One guess. Its features fold away to their counts: on phones only the
 * latest guess starts open (and the previous one folds when a new one comes),
 * on wider screens every guess does.
 */
/** The three counts a folded guess shows, styled like its feature chips. */
const COUNTS = [
  { match: 'correct', label: 'present', Icon: Check, tone: 'text-main' },
  { match: 'partial', label: 'partial', Icon: Ball, tone: 'text-amber-400' },
  { match: 'incorrect', label: 'absent', Icon: Xcancel, tone: 'text-danger' },
] as const;

/** Only the position moves: the name and hints change size between cells. */
const MOVE = { layout: 'position', transition: { duration: 0.35 } } as const;

/**
 * One guess. Its features fold away: on phones only the latest guess starts
 * open (and the previous one folds when a new one comes), on wider screens
 * every guess does. Folding moves the name and the hints from the language
 * column into one row on the features side (shared `layoutId`s), next to the
 * counts of each match.
 */
function GuessRow({
  guess,
  hints: shownHints,
  latest,
}: {
  guess: LanguageGuess;
  hints: GuessHintsData;
  latest: boolean;
}) {
  const t = useTranslations('Game');
  const tStatus = useTranslations('HowToPlayPage.status');
  const phone = useMediaQuery('(max-width: 767px)');
  const [open, setOpen] = useState(latest || !phone);
  const { id, name, exonym, matching } = guess;

  useEffect(() => {
    setOpen(latest || !phone);
  }, [latest, phone]);

  const toggle = () => setOpen(o => !o);

  const label = (
    <motion.span layoutId={`${id}-name`} {...MOVE} className='block'>
      <LangImage code={id} /> {name} {exonym && `(${exonym})`}
    </motion.span>
  );
  const hints = (
    <motion.span layoutId={`${id}-hints`} {...MOVE} className='block'>
      <GuessHints
        hints={shownHints}
        card={!open}
        className={cn(!open && 'mt-0 justify-start gap-2 md:gap-2.5')}
      />
    </motion.span>
  );

  return (
    <TableRow>
      <TableCell className='md:w-36 text-center border-r-2 border-border'>
        {open && (
          <>
            {label}
            {hints}
          </>
        )}
        <button
          type='button'
          aria-expanded={open}
          aria-label={`${name}: ${open ? t('hide') : t('show')} ${t('features')}`}
          onClick={toggle}
          className={cn(
            'mx-auto grid size-7 place-content-center rounded-full border-2 border-border bg-secondary-background',
            open && 'mt-2',
          )}
        >
          <Chevron
            className={cn('transition-transform', open && 'rotate-180')}
          />
        </button>
      </TableCell>
      <TableCell>
        {open ? (
          <motion.div
            className='flex gap-2.5 flex-wrap'
            variants={containerVariants}
            initial='hidden'
            animate='visible'
          >
            {matching.correct.map(f => (
              <Feature key={name + f} id={f} match='correct' />
            ))}
            {matching.partial.map(f => (
              <Feature key={name + f} id={f} match='partial' />
            ))}
            {matching.incorrect.map(f => (
              <Feature key={name + f} id={f} match='incorrect' />
            ))}
          </motion.div>
        ) : (
          // The arrow in the language column is the keyboard control.
          <button
            type='button'
            tabIndex={-1}
            onClick={toggle}
            className='flex w-full flex-wrap items-center gap-2 text-left md:gap-2.5'
          >
            <span className='font-heading'>{label}</span>
            {hints}
            {COUNTS.map(({ match, label: key, Icon, tone }, i) => (
              <motion.span
                key={match}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.15 + i * 0.08 }}
                className={FOLDED_CARD}
              >
                <Icon className={tone} />
                <span className='font-heading text-lg leading-none'>
                  {matching[match].length}
                </span>
                <span className='font-heading'>{tStatus(`${key}.label`)}</span>
              </motion.span>
            ))}
          </button>
        )}
      </TableCell>
    </TableRow>
  );
}

export default GuessesTable;
