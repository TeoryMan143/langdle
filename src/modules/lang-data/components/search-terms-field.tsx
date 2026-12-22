'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Input } from '@/core/components/ui/input';
import { Label } from '@/core/components/ui/label';

export const toSearchTermsText = (terms: string[]) => terms.join(', ');

/** The comma separated terms as a list: trimmed, without empty or repeated ones. */
export const fromSearchTermsText = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map(term => term.trim())
      .filter(Boolean),
  ),
];

type Props = {
  value: string;
  onChange: (text: string) => void;
};

/** Other names the pickers find a language by, typed comma separated. */
function SearchTermsField({ value, onChange }: Props) {
  const t = useTranslations('LangData');
  const id = useId();

  return (
    <div className='grid content-start gap-2'>
      <Label htmlFor={id}>{t('searchParams')}</Label>
      <Input
        id={id}
        value={value}
        placeholder='castellano, español'
        autoComplete='off'
        onChange={e => onChange(e.target.value)}
      />
      <p className='text-xs text-foreground/70'>{t('searchParamsHint')}</p>
    </div>
  );
}

export default SearchTermsField;
