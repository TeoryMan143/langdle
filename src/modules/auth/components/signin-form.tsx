'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import Google from '@/core/components/icons/google';
import { Button, buttonVariants } from '@/core/components/ui/button';
import { safeNextPath, withNext } from '@/core/lib/redirect';
import { cn } from '@/core/lib/utils';
import { Link, useRouter } from '@/i18n/navigation';
import { signInUser } from '../actions';
import { signInSchema } from '../schemas/signin';
import type { SignInSchema } from '../types';
import FormInput from './form-input';
import FormPasswordInput from './form-password-input';

function SignInForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isLoading },
  } = useForm<SignInSchema>({
    resolver: zodResolver(signInSchema),
  });

  const router = useRouter();
  const t = useTranslations('AuthPage');

  const sParams = useSearchParams();
  const next = safeNextPath(sParams.get('next'));

  const onSubmit = async (data: SignInSchema) => {
    const toastId = toast.loading(`${t('signingIn')}...`);

    const res = await signInUser(data);

    if (res.error && typeof res.error === 'string') {
      toast.error(t(`errors.${res.error}`), { id: toastId });
      return;
    }

    if (res.error && typeof res.error === 'object') {
      Object.entries(res.error.fieldErrors).forEach(([key, value]) => {
        setError(key as keyof SignInSchema, {
          message: value.join(', '),
        });
      });

      toast.error(t('errors.dataValidation'), { id: toastId });
      return;
    }

    toast.success(t('signedIn'), { id: toastId });
    router.push(next ?? '/account');
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className='space-y-4 mx-10 lg:mx-0'>
      <div className='flex flex-col gap-2'>
        <FormInput
          className={cn({
            'ring-2 ring-red-500 focus-visible:ring-red-500': errors.nickname,
          })}
          placeholder={t('nickname')}
          {...register('nickname')}
        />
        {errors.nickname && <InputError message={errors.nickname.message} />}
        <FormPasswordInput
          className={cn({
            'ring-2 ring-red-500 focus-visible:ring-red-500': errors.password,
          })}
          placeholder={t('password')}
          {...register('password')}
        />
        {errors.password && <InputError message={errors.password.message} />}
      </div>
      <div className='flex justify-center gap-2'>
        <Button disabled={isLoading} type='submit'>
          {isLoading ? t('signingIn') : t('signIn')}
        </Button>
        <a
          className={cn(
            buttonVariants(),
            'bg-secondary-background text-foreground',
          )}
          href={withNext('/api/auth/google', next)}
        >
          <Google />
        </a>
      </div>
      <div>
        <p className='text-center'>
          {t('noAccount')}{' '}
          <Link
            href={withNext('/signup', next)}
            className='text-green-700 hover:underline hover:text-soft-det'
          >
            {t('signUpHere')}
          </Link>
        </p>
      </div>
    </form>
  );
}

function InputError({ message }: { message?: string }) {
  return <p className='text-danger text-sm'>{message}</p>;
}

export default SignInForm;
