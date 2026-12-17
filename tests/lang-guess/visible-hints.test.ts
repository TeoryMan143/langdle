import { expect, test } from 'vitest';
import { visibleHints } from '@/modules/lang-guess/components/guess-hints';

const hints = { distanceKm: 1053, bearing: 207, relation: 'genus' } as const;

test('no hint shows before it is traded for', () => {
  expect(visibleHints(hints, {}, 3)).toEqual({});
});

test('a traded hint shows from the guess it was traded on, and after', () => {
  const unlocks = { location: 1, family: 2 };

  expect(visibleHints(hints, unlocks, 0)).toEqual({});
  expect(visibleHints(hints, unlocks, 1)).toEqual({
    distanceKm: 1053,
    bearing: 207,
  });
  expect(visibleHints(hints, unlocks, 2)).toEqual(hints);
  expect(visibleHints(hints, unlocks, 4)).toEqual(hints);
});

test('a guess without hints shows none, traded or not', () => {
  expect(visibleHints(undefined, { location: 0, family: 0 }, 1)).toEqual({});
});
