import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import messages from '@/../messages/en.json';
import HintUnlocks from '@/modules/lang-guess/components/hint-unlocks';
import type { HintUnlocks as Unlocks } from '@/modules/lang-guess/types';

const render = (unlocks: Unlocks) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale='en' timeZone='UTC' messages={messages}>
      <HintUnlocks unlocks={unlocks} canUnlock onUnlock={() => {}} />
    </NextIntlClientProvider>,
  );

/** Each button's opening tag and text, in order. */
const buttons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map(
    ([, attrs, body]) => ({
      disabled: /\sdisabled=""/.test(attrs),
      text: body.replace(/<[^>]+>/g, ''),
    }),
  );

test('both hints can be claimed at first', () => {
  expect(buttons(render({}))).toEqual([
    { disabled: false, text: 'Location hint' },
    { disabled: false, text: 'Family hint' },
  ]);
});

test('a claimed hint stays in place, marked claimed and disabled', () => {
  expect(buttons(render({ location: 0 }))).toEqual([
    { disabled: true, text: 'Location hint (claimed)' },
    { disabled: false, text: 'Family hint' },
  ]);
  expect(buttons(render({ location: 0, family: 2 }))).toEqual([
    { disabled: true, text: 'Location hint (claimed)' },
    { disabled: true, text: 'Family hint (claimed)' },
  ]);
});
