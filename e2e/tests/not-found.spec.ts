import { expect, test } from '@playwright/test';

test('an unknown address shows "page not found" with its own title and a way home', async ({ page }) => {
  for (const path of ['nope', 'discover/nope']) {
    await page.goto(`/#/${path}`);
    await expect(page.getByRole('heading', { level: 1, name: 'העמוד לא נמצא' })).toBeVisible();
    await expect(page).toHaveTitle('העמוד לא נמצא | Shutafit');
  }
  await page.getByRole('link', { name: 'לדף הבית' }).click();
  await expect(page).toHaveURL(/#\/$/);
});
