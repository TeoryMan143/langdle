'use client';

import { useTranslations } from 'next-intl';
import { dongle } from '@/core/lib/fonts';
import { cn } from '@/core/lib/utils';
import { Link } from '@/i18n/navigation';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import Admin from '../icons/admin';
import Home from '../icons/home';
import Language from '../icons/language';
import User from '../icons/user';
import { buttonVariants } from '../ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';
import LangDataAllowed from './lang-data-allowed';
import LocaleSelector from './locale-selector';
import OptionsSidebar from './options-sidebar';
import ThemeSwitch from './theme-switch';

const navButtonClass = cn(
  buttonVariants({ variant: 'noShadow', size: 'icon' }),
  'bg-secondary-background text-foreground hover:bg-background',
);

/** An icon-only nav button, named by its tooltip and its aria-label. */
function NavLink({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link className={navButtonClass} href={href} aria-label={label} />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side='bottom'>{label}</TooltipContent>
    </Tooltip>
  );
}

function Header() {
  const { session } = useAuth();
  const t = useTranslations('Nav');

  return (
    <header className='bg-main relative border-b-2 border-border'>
      <div className='absolute top-1/2 -translate-y-1/2 left-3 z-20 hidden md:flex items-center gap-3'>
        <LocaleSelector className='w-50 truncate' />
        <ThemeSwitch />
      </div>
      <h1
        className={`${dongle.className} text-left ml-3 text-6xl lg:text-8xl lg:ml-0 text-white md:text-center relative top-1 md:top-2 overflow-clip`}
      >
        <Link href='/'>LANGDLE</Link>
      </h1>
      <div className='absolute top-1/2 -translate-y-1/2 right-3 md:right-7 md:space-x-3'>
        <div className='flex md:hidden' data-account-button>
          <OptionsSidebar />
        </div>
        <TooltipProvider>
          <div className='hidden gap-3 md:flex'>
            <NavLink href='/' label={t('home')}>
              <Home />
            </NavLink>
            <NavLink href='/howtoplay' label={t('howToPlay')}>
              ?
            </NavLink>
            <NavLink href='/data/public' label={t('publicData')}>
              <Language />
            </NavLink>
            <div className='flex' data-account-button>
              <NavLink
                href={session ? '/account' : '/signup'}
                label={session ? t('account') : t('signUp')}
              >
                <User />
              </NavLink>
            </div>
            <LangDataAllowed>
              <NavLink href='/data' label={t('data')}>
                <Admin />
              </NavLink>
            </LangDataAllowed>
          </div>
        </TooltipProvider>
      </div>
    </header>
  );
}
export default Header;
