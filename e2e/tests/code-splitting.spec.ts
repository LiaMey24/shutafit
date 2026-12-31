// Screens download when first opened. These tests hold a screen's code back to see what happens meanwhile.
import { expect, test, type Page } from '@playwright/test';

/** Holds requests for one screen's code until the returned function is called. */
async function hold(page: Page, screen: string) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(`**/src/screens/${screen}.tsx*`, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}
const splash = (page: Page) => page.locator('div.fixed.inset-0.z-\\[90\\]');

test('focus waits on the loading screen and then moves to its heading', async ({ page }) => {
  const release = await hold(page, 'Login');
  await page.goto('/');
  await expect(splash(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await expect(page.locator('[data-screen-loading]')).toHaveText('טוען...');
  await expect(page.locator('main#main')).toBeFocused();
  await expect(page).toHaveTitle('התחברות והרשמה | Shutafit');
  release();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('the brand splash stays until the first screen has arrived', async ({ page }) => {
  const release = await hold(page, 'Privacy');
  await page.goto('/#/privacy');
  await page.waitForTimeout(5000); // longer than the splash takes when ready, shorter than its 8 s cap
  await expect(splash(page)).toHaveCount(1);
  release();
  await expect(splash(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('a screen whose code cannot be downloaded shows the crash screen with a reload button', async ({ page }) => {
  await page.route('**/src/screens/Privacy.tsx*', (route) => route.abort());
  await page.goto('/#/privacy');
  await expect(page.getByRole('button', { name: 'טעינה מחדש' })).toBeVisible();
});
