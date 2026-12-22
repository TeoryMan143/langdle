import { expect, type Page, test } from '@playwright/test';

/** The dark theme: the system's by default, then the player's choice. */

const isDark = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains('dark'));

const darkSwitch = (page: Page) =>
  page.getByRole('banner').getByRole('switch', { name: 'Dark theme' });

test.describe('on a dark system', () => {
  test.use({ colorScheme: 'dark' });

  test('starts dark', async ({ page }) => {
    await page.goto('/');

    expect(await isDark(page)).toBe(true);
    await expect(darkSwitch(page)).toBeChecked();
  });

  test('keeps the light theme once chosen', async ({ page }) => {
    await page.goto('/');
    await darkSwitch(page).click();

    expect(await isDark(page)).toBe(false);
    await page.reload();
    expect(await isDark(page)).toBe(false);
    await expect(darkSwitch(page)).not.toBeChecked();
  });
});

test.describe('on a light system', () => {
  test.use({ colorScheme: 'light' });

  test('starts light and turns dark from the switch', async ({ page }) => {
    await page.goto('/');
    expect(await isDark(page)).toBe(false);

    await darkSwitch(page).click();

    expect(await isDark(page)).toBe(true);
    await page.reload();
    expect(await isDark(page)).toBe(true);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 600 }, colorScheme: 'light' });

  test('has the switch in the menu, next to the language', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('banner').getByRole('button').click();

    await page.getByRole('switch', { name: 'Dark theme' }).click();

    expect(await isDark(page)).toBe(true);
  });
});
