'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useLocalStorage } from 'usehooks-ts';
import { Tooltip, TooltipContent } from '@/core/components/ui/tooltip';
import { useAuth } from '../hooks/use-auth';

/** The header's way to the account: its button, or the menu on phones. */
const accountButton = () =>
  Array.from(
    document.querySelectorAll<HTMLElement>('[data-account-button]'),
  ).find(button => button.getClientRects().length > 0) ?? null;

/** Invites a signed out player to sign up, once per browser. */
function SignUpHint() {
  const t = useTranslations('Nav');
  const { session } = useAuth();
  const [seen, setSeen] = useLocalStorage('signup-hint-seen', false);
  const [open, setOpen] = useState(!session && !seen);

  useEffect(() => {
    const button = accountButton();

    if (!open || !button) {
      return;
    }

    setSeen(true);
    button.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    // The button's own tooltip opens in the same place.
    const close = () => setOpen(false);
    button.addEventListener('pointerenter', close);

    return () => button.removeEventListener('pointerenter', close);
  }, [open, setSeen]);

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipContent role='status' side='bottom' anchor={accountButton}>
        {t('signUpHint')}
      </TooltipContent>
    </Tooltip>
  );
}

export default SignUpHint;
