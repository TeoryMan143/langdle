import { expect, type Page, test } from '@playwright/test';
import { createClient } from 'redis';
import type { StoredGameLog } from '@/modules/game-logs/types';

/** The daily game, whose language is Italian (`tests/support/e2e-setup.ts`). */

const hint = (page: Page, name: 'Location' | 'Family') =>
  page.getByRole('button', { name: `${name} hint` });

const row = (page: Page, lang: string) =>
  page.getByRole('row').filter({ hasText: lang });

const attemptsLeft = (page: Page, left: number) =>
  expect(page.getByText(`Attempts left: ${left}`)).toBeVisible();

async function guess(page: Page, lang: string) {
  await page.getByPlaceholder('Type your guess').fill(lang);
  await page.getByRole('button', { name: lang }).click();
  await page.getByRole('button', { name: 'Guess', exact: true }).click();
}

/** A wrong guess, done once its row is on the board. */
async function miss(page: Page, lang: string) {
  await guess(page, lang);
  await expect(row(page, lang)).toBeVisible();
}

/** The hints this browser reported, oldest first. */
async function loggedHints(page: Page) {
  const visitorId = await page.evaluate(() =>
    localStorage.getItem('visitor-id'),
  );
  const redis = createClient({ url: process.env.E2E_REDIS_URL });
  await redis.connect();

  try {
    const day = new Date().toISOString().slice(0, 10);
    const entries = await redis.xRange(`gamelog:${day}`, '-', '+');

    return entries
      .map(({ message }) => JSON.parse(message.data) as StoredGameLog)
      .filter(log => log.visitorId === visitorId && log.event === 'hint')
      .map(log => [log.hint, log.attempt]);
  } finally {
    await redis.quit();
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await attemptsLeft(page, 6);
});

test('a hint costs an attempt and shows from the latest guess on', async ({
  page,
}) => {
  await expect(hint(page, 'Location')).toBeDisabled();
  await expect(hint(page, 'Family')).toBeDisabled();

  await miss(page, 'Turkish');
  await expect(row(page, 'Turkish')).not.toContainText('km');
  await expect(row(page, 'Turkish')).not.toContainText('Other family');

  await hint(page, 'Family').click();
  await attemptsLeft(page, 4);
  await expect(row(page, 'Turkish')).toContainText('Other family');
  await expect(row(page, 'Turkish')).not.toContainText('km');

  await miss(page, 'Spanish');
  await expect(row(page, 'Spanish')).toContainText('Same branch');

  await hint(page, 'Location').click();
  await attemptsLeft(page, 2);
  await expect(row(page, 'Spanish')).toContainText('km');
  await expect(row(page, 'Turkish')).not.toContainText('km');
});

test('a claimed hint stays in place, disabled', async ({ page }) => {
  await miss(page, 'Spanish');

  const family = hint(page, 'Family');
  const before = await family.boundingBox();
  await hint(page, 'Location').click();

  await expect(hint(page, 'Location')).toHaveAccessibleName(
    'Location hint (claimed)',
  );
  await expect(hint(page, 'Location')).toBeDisabled();
  expect(await family.boundingBox()).toEqual(before);
});

test('a hint never takes the last attempt', async ({ page }) => {
  for (const lang of ['Spanish', 'German', 'Turkish', 'Vietnamese', 'Thai']) {
    await miss(page, lang);
  }

  await attemptsLeft(page, 1);
  await expect(hint(page, 'Location')).toBeDisabled();
  await expect(hint(page, 'Family')).toBeDisabled();
});

test('traded hints count towards losing the game', async ({ page }) => {
  await miss(page, 'Spanish');
  await hint(page, 'Location').click();
  await hint(page, 'Family').click();
  await miss(page, 'German');
  await miss(page, 'Turkish');
  await attemptsLeft(page, 1);
  await expect(page.getByRole('dialog')).toBeHidden();

  await guess(page, 'Thai');

  await expect(page.getByRole('dialog')).toContainText('Italian');
});

test('traded hints survive a reload', async ({ page }) => {
  await miss(page, 'Spanish');
  await hint(page, 'Family').click();
  await attemptsLeft(page, 4);

  await page.reload();

  await attemptsLeft(page, 4);
  await expect(hint(page, 'Family')).toBeDisabled();
  await expect(row(page, 'Spanish')).toContainText('Same branch');
});

test('each traded hint is logged with the attempt it used', async ({
  page,
}) => {
  await miss(page, 'Spanish');
  await hint(page, 'Family').click();
  await miss(page, 'German');
  await hint(page, 'Location').click();

  await expect
    .poll(() => loggedHints(page))
    .toEqual([
      ['family', 2],
      ['location', 4],
    ]);
});
