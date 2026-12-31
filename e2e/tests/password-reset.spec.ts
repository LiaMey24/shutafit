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
  const again = page.getByLabel('אימות סיסמה');
  await field.fill('short');
  await again.fill('short');
  await page.getByRole('button', { name: 'שמירת הסיסמה' }).click();
  expect(await field.evaluate((el: HTMLInputElement) => el.validity.tooShort)).toBe(true);
  await field.fill('long-enough-1');
  await again.fill('long-enough-1');
  await page.getByRole('button', { name: 'שמירת הסיסמה' }).click();
  await expect(page.getByText('הסיסמה שונתה')).toBeFocused();
  expect(await page.evaluate(() => localStorage.getItem('e2e-new-password'))).toBe('long-enough-1');
  await page.getByRole('link', { name: 'כניסה' }).click();
  await expect(page.getByRole('heading', { name: 'התחברות' })).toBeVisible();
});

test('an expired, used or missing link explains and offers a new one', async ({ page }) => {
  await page.goto('/?reset-password=1&error=INVALID_TOKEN');
  await expect(page.getByText('הקישור לא תקין')).toBeVisible();
  await page.getByRole('link', { name: 'בקשת קישור חדש' }).click();
  await expect(page.getByRole('heading', { name: 'איפוס סיסמה' })).toBeVisible();

  await page.goto('/?reset-password=1&token=used-token');
  await page.getByLabel('סיסמה חדשה', { exact: true }).fill('long-enough-1');
  await page.getByLabel('אימות סיסמה').fill('long-enough-1');
  await page.getByRole('button', { name: 'שמירת הסיסמה' }).click();
  await expect(page.getByText('הקישור לא תקין')).toBeVisible();

  await page.goto('/#/reset-password');
  await page.reload();
  await expect(page.getByText('הקישור לא תקין')).toBeVisible();
});

test('the reset screens work in English', async ({ page }) => {
  await page.goto('/#/forgot-password');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.getByRole('heading', { name: 'Reset password' })).toBeVisible();
  await expect(page).toHaveTitle('Reset password | Shutafit');
  await expect(page.getByRole('link', { name: 'Back to log in' })).toBeVisible();
});

test('an address without a full domain is refused before anything is sent', async ({ page }) => {
  await page.goto('/#/forgot-password');
  await page.getByLabel('אימייל').fill('name@gmail');
  await page.getByRole('button', { name: 'שליחת קישור' }).click();
  await expect(page.getByRole('alert')).toContainText('כתובת אימייל מלאה');
  expect(await page.evaluate(() => localStorage.getItem('e2e-reset-request'))).toBeNull();
});

test('someone still signed in can use the link and continue to the app', async ({ page }) => {
  await page.goto('/#/login');
  await page.evaluate(() => localStorage.setItem('e2e-user', JSON.stringify({ id: 'u-signedin', email: 'signedin@example.test', name: 'signedin' })));
  await page.goto('/?reset-password=1&token=good-token');
  await page.getByLabel('סיסמה חדשה', { exact: true }).fill('long-enough-1');
  await page.getByLabel('אימות סיסמה').fill('long-enough-1');
  await page.getByRole('button', { name: 'שמירת הסיסמה' }).click();
  await expect(page.getByRole('link', { name: 'המשך לאפליקציה' })).toBeVisible();
});

for (const lang of ['he', 'en']) test(`the reset screens fit a narrow screen at 200% text (${lang})`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/#/login');
  await page.evaluate((l) => localStorage.setItem('shutafit-lang', l), lang);
  for (const url of ['/#/forgot-password', '/?reset-password=1&token=good-token', '/?reset-password=1&error=INVALID_TOKEN']) {
    await page.goto(url);
    if (url.startsWith('/#')) await page.reload();
    await expect(page.locator('main h1')).toBeVisible();
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const h1 = (await page.locator('main h1').boundingBox())!;
    expect(await page.locator('main h1').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(h1.x).toBeGreaterThanOrEqual(0);
  }
});
