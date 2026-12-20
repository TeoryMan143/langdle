import type { Page } from '@playwright/test';

/** Picks a language in the search and guesses it, as a player does. */
export async function guess(page: Page, lang: string) {
  await page.getByPlaceholder('Type your guess').fill(lang);
  await page.getByRole('button', { name: lang }).click();
  await page.getByRole('button', { name: 'Guess', exact: true }).click();
}
