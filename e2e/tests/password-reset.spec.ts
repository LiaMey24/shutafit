import { expect, test, type Page } from '@playwright/test';

const SENT = 'אם יש חשבון עם הכתובת הזו';

async function ask(page: Page, email: string) {
  await page.goto('/#/login');
  await page.getByLabel('אימייל').fill(email);
  await page.getByRole('link', { name: 'שכחת סיסמה?' }).click();
  await expect(page.getByRole('heading', { name: 'איפוס סיסמה' })).toBeVisible();
  await expect(page.getByLabel('אימייל')).toHaveValue(email);
  await page.getByRole('button', { name: 'שליחת קישור' }).click();
}

test('asking for a link shows the same message and records where the link returns', async ({ page }) => {
  await ask(page, 'someone@example.test');
  await expect(page.getByText(SENT)).toBeFocused();
  const request = await page.evaluate(() => JSON.parse(localStorage.getItem('e2e-reset-request')!));
  expect(request).toEqual({ email: 'someone@example.test', redirectTo: 'http://localhost:5199/?reset-password=1' });
});

test('a lost connection and too many requests are reported', async ({ page }) => {
  await ask(page, 'offline@example.test');
  await expect(page.getByRole('alert')).toContainText('אין חיבור לשרת');
  await ask(page, 'ratelimit@example.test');
  await expect(page.getByRole('alert')).toContainText('יותר מדי בקשות');
});

test('the emailed link sets a new password', async ({ page }) => {
  await page.goto('/?reset-password=1&token=good-token');
  await expect(page).toHaveURL('http://localhost:5199/#/reset-password');
  const field = page.getByLabel('סיסמה חדשה', { exact: true });
  await field.fill('short');
  await page.getByRole('button', { name: 'שמירת הסיסמה' }).click();
  expect(await field.evaluate((el: HTMLInputElement) => el.validity.tooShort)).toBe(true);
  await field.fill('long-enough-1');
  await page.getByRole('button', { name: 'שמירת הסיסמה' }).click();
  await expect(page.getByText('הסיסמה שונתה')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('e2e-new-password'))).toBe('long-enough-1');
  await page.getByRole('link', { name: 'כניסה' }).click();
  await expect(page.getByRole('heading', { name: 'התחברות' })).toBeVisible();
});

test('an expired, used or missing link explains and offers a new one', async ({ page }) => {
  await page.goto('/?reset-password=1&error=INVALID_TOKEN');
  await expect(page.getByRole('heading', { name: 'הקישור לא תקין' })).toBeVisible();
  await page.getByRole('link', { name: 'בקשת קישור חדש' }).click();
  await expect(page.getByRole('heading', { name: 'איפוס סיסמה' })).toBeVisible();

  await page.goto('/?reset-password=1&token=used-token');
  await page.getByLabel('סיסמה חדשה', { exact: true }).fill('long-enough-1');
  await page.getByRole('button', { name: 'שמירת הסיסמה' }).click();
  await expect(page.getByRole('heading', { name: 'הקישור לא תקין' })).toBeVisible();

  await page.goto('/#/reset-password');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'הקישור לא תקין' })).toBeVisible();
});

test('the reset screens work in English', async ({ page }) => {
  await page.goto('/#/forgot-password');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.getByRole('heading', { name: 'Reset password' })).toBeVisible();
  await expect(page).toHaveTitle('Reset password | Shutafit');
  await expect(page.getByRole('link', { name: 'Back to log in' })).toBeVisible();
});
