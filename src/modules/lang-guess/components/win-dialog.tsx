'use client';

import { useTranslations } from 'next-intl';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/core/components/ui/dialog';
import { Language } from '@/core/types';
import LangImage from '@/modules/lang-data/components/lang-image';
import Streaks from './streaks';

function WinDialog({
  lang,
  daily,
  onClosed,
}: {
  lang: Language;
  daily: boolean;
  onClosed: () => void;
}) {
  const t = useTranslations('Game');

  return (
    <Dialog defaultOpen onOpenChangeComplete={open => !open && onClosed()}>
      <DialogContent>
        <DialogTitle className='text-center'>{t('congrats')}</DialogTitle>
        <div className='h-full flex flex-col justify-center items-center gap-2'>
          <p>{t('youGuessed', { lang: lang.name })}</p>
          <LangImage className='h-32 w-auto' code={lang.id} />
          {daily && <Streaks className='mt-2' />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default WinDialog;
