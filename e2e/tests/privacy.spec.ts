import { expect, test } from '@playwright/test';

test('the privacy page opens without login, in Hebrew and English', async ({ page }) => {
  await page.goto('/#/privacy');
  await expect(page.getByRole('heading', { level: 1, name: 'פרטיות ב-Shutafit' })).toBeVisible();
  await expect(page).toHaveTitle('מדיניות פרטיות | Shutafit');
  await expect(page.getByRole('link', { name: 'michelle.mor@mail.huji.ac.il' })).toHaveAttribute('href', 'mailto:michelle.mor@mail.huji.ac.il');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy at Shutafit' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('sign-up and My Profile link to it, and what was typed stays', async ({ page, context }) => {
  await page.goto('/#/welcome');
  await page.getByRole('link', { name: 'בואו נתחיל' }).click();
  await page.getByLabel('שם', { exact: true }).fill('פרטית');
  const [policy] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name: /מדיניות פרטיות/ }).click()]);
  await expect(policy.getByRole('heading', { level: 1, name: 'פרטיות ב-Shutafit' })).toBeVisible();
  await policy.close();
  await expect(page.getByLabel('שם', { exact: true })).toHaveValue('פרטית');

  await page.getByLabel('אימייל').fill(`privacy-${Date.now()}@example.test`);
  await page.locator('#password').fill('Secret-123');
  await page.locator('#password-confirm').fill('Secret-123');
  await page.getByRole('button', { name: 'הרשמה' }).click();
  await expect(page).toHaveURL(/onboarding/);
  await expect(page.getByRole('link', { name: /מדיניות פרטיות/ })).toHaveAttribute('target', '_blank');

  // Finish sign-up through the screens: My Profile needs a saved profile.
  await page.getByLabel('שם פרטי', { exact: true }).fill('פרטית');
  await page.getByLabel('גיל (18+)').fill('25');
  const next = page.getByRole('button', { name: 'המשך' });
  await next.click();
  await page.getByRole('combobox', { name: 'חיפוש עיר או שכונה' }).fill('תל אביב');
  await page.keyboard.press('Enter');
  await next.click();
  await next.click();
  const scenarios = page.getByRole('radiogroup');
  await expect(scenarios).toHaveCount(6);
  for (let i = 0; i < 6; i++) await scenarios.nth(i).getByRole('radio').nth(2).click();
  await page.getByRole('button', { name: 'סיום והתחלת הגילוי' }).click();
  await expect(page).toHaveURL(/discover/);
  await page.goto('/#/me');
  await page.getByRole('link', { name: 'מדיניות פרטיות' }).click();
  await expect(page).toHaveURL(/#\/privacy$/);
  await page.getByRole('button', { name: 'חזרה' }).click();
  await expect(page).toHaveURL(/#\/me$/);
});

test('the floating buttons do not cover each other at 200% text on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/#/privacy');
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const boxes = [];
  for (const name of ['לדף הבית', 'Switch to English', /מעבר למצב/, 'תפריט נגישות']) boxes.push((await page.getByRole('button', { name }).boundingBox())!);
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) expect(a.x + a.width <= b.x || b.x + b.width <= a.x).toBe(true);
});
