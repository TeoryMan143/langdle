'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useLocalStorage } from 'usehooks-ts';
import { dayStreak } from '@/core/lib/utils';
import { useAuth } from '@/modules/auth/hooks/use-auth';
import { getStreaks } from '../actions';
import type { Streaks } from '../types';

export const streaksKey = ['guess', 'streaks'];

/**
 * Every daily game this browser finished, `yyyy-mm-dd` → won. The streaks of
 * a signed out player; read after mount so the server render matches.
 */
export function useDailyResults() {
  return useLocalStorage<Record<string, boolean>>(
    'daily-results',
    {},
    { initializeWithValue: false },
  );
}

/**
 * The player's streaks: from their history when signed in, from this
 * browser's results otherwise. Undefined while the history loads.
 */
export function useStreaks(): Streaks | undefined {
  const { user } = useAuth();
  const [results] = useDailyResults();

  const { data } = useQuery({
    queryKey: [...streaksKey, user?.id],
    queryFn: async () => {
      const res = await getStreaks();

      if (!res.success) {
        throw new Error(res.error);
      }

      return res.result;
    },
    enabled: !!user,
  });

  const local = useMemo(() => {
    const days = Object.keys(results);

    return {
      play: dayStreak(days),
      win: dayStreak(days.filter(day => results[day])),
    };
  }, [results]);

  return user ? data : local;
}
