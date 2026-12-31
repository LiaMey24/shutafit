import { expect, test } from '@playwright/test';

test('a new account can go back from the first sign-up step to the landing page', async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('/');
  await expect(page).toHaveTitle(/ברוכים הבאים/);
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill('Navya');
  await page.getByLabel('אימייל').fill('navya@example.test');
  await page.getByLabel('סיסמה', { exact: true }).fill('local-e2e-only');
  await page.getByLabel('אימות סיסמה').fill('local-e2e-only');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await expect(page).toHaveURL(/onboarding/);

  // The first step offers a way back; nothing has been saved yet.
  await page.getByRole('button', { name: 'חזרה לדף הפתיחה' }).click();
  await expect(page).toHaveURL(/welcome/);
  await expect(page.getByRole('heading', { name: 'בית מתחיל באנשים הנכונים' })).toBeVisible();
});
