'use client';

import type { ClassValue } from 'clsx';
import { Moon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { THEME_KEY } from '@/core/lib/theme';
import { cn } from '@/core/lib/utils';
import { Switch } from '../ui/switch';

/** Turns the dark theme on or off and keeps the choice on the device. */
function ThemeSwitch({ className }: { className?: ClassValue }) {
  const t = useTranslations('Nav');
  const [dark, setDark] = useState(false);

  // The layout's script already picked the theme: read it once mounted.
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
  }, []);

  const handleChange = (checked: boolean) => {
    document.documentElement.classList.toggle('dark', checked);
    localStorage.setItem(THEME_KEY, checked ? 'dark' : 'light');
    setDark(checked);
  };

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Moon className='size-5' aria-hidden />
      <Switch
        checked={dark}
        onCheckedChange={handleChange}
        aria-label={t('darkTheme')}
      />
    </div>
  );
}

export default ThemeSwitch;
