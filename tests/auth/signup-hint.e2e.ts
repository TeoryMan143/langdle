import { expect, type Page, test } from '@playwright/test';
import { guess } from '../support/e2e-game';

/** The invitation to sign up after a signed out player's first game. */

const hint = (page: Page) =>
  page.getByText('Create an account to save your progress');

const closeDialog = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

/** The hint hangs right below the element, within its reach. */
async function expectBelow(page: Page, name: string, role: 'link' | 'button') {
  const button = await page
    .getByRole('banner')
    .getByRole(role, { name })
    .boundingBox();

  await expect
    .poll(async () => {
      const box = await hint(page).boundingBox();

      return (
        !!box &&
        !!button &&
        box.y >= button.y + button.height &&
        box.y < button.y + button.height + 20 &&
        box.x < button.x + button.width &&
        box.x + box.width > button.x
      );
    })
    .toBe(true);
}

test('shows on the account button once the final dialog closes', async ({
  page,
}) => {
  await page.goto('/');
  await guess(page, 'Italian');
  await expect(page.getByRole('dialog')).toContainText('Italian');
  await expect(hint(page)).toBeHidden();

  await closeDialog(page);

  await expect(hint(page)).toBeVisible();
  await expectBelow(page, 'Sign up', 'link');
});

test('shows after a lost game too', async ({ page }) => {
  await page.goto('/');

  for (const lang of ['Spanish', 'German', 'Turkish', 'Vietnamese', 'Thai']) {
    await guess(page, lang);
    await expect(page.getByRole('row').filter({ hasText: lang })).toBeVisible();
  }

  await guess(page, 'Japanese');
  await closeDialog(page);

  await expect(hint(page)).toBeVisible();
});

test('goes away on a click and never comes back', async ({ page }) => {
  await page.goto('/');
  await guess(page, 'Italian');
  await closeDialog(page);
  await expect(hint(page)).toBeVisible();

  await page.getByRole('heading', { level: 2 }).click();
  await expect(hint(page)).toBeHidden();

  // The finished daily game opens its dialog again on every load.
  await page.reload();
  await closeDialog(page);
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.waitForTimeout(500);
  await expect(hint(page)).toBeHidden();
});

test('gives way to the label of the account button', async ({ page }) => {
  await page.goto('/');
  await guess(page, 'Italian');
  await closeDialog(page);
  await expect(hint(page)).toBeVisible();

  await page.getByRole('link', { name: 'Sign up' }).hover();

  await expect(hint(page)).toBeHidden();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 600 } });

  test('shows on the menu, scrolled back into view', async ({ page }) => {
    await page.goto('/');
    await guess(page, 'Italian');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

    await closeDialog(page);

    await expect(hint(page)).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('banner')).toBeInViewport();
  });
});
