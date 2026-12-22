import { describe, expect, test } from 'vitest';
import {
  fromSearchTermsText,
  toSearchTermsText,
} from '@/modules/lang-data/components/search-terms-field';

describe('search terms text', () => {
  test('lists the terms separated by commas', () => {
    expect(toSearchTermsText(['castellano', 'español'])).toBe(
      'castellano, español',
    );
  });

  test('splits on commas, trims, drops empty and repeated terms', () => {
    expect(fromSearchTermsText(' castellano,, español , castellano, ')).toEqual(
      ['castellano', 'español'],
    );
  });

  test('an empty text is no terms', () => {
    expect(fromSearchTermsText('  ')).toEqual([]);
  });
});
