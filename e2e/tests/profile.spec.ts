import { expect, test } from '@playwright/test';

// Answers given in the real screens must come back from the database after the local cache is gone.
test('questionnaire answers survive a login on another device', async ({ page }) => {
  const login = () => page.evaluate(() => localStorage.setItem('e2e-user', JSON.stringify({ id: 'u-pet', email: 'pet@example.test', name: 'pet' })));
  await page.goto('/#/login');
  await login();
  await page.goto('/#/onboarding');
  await page.reload();

  const next = page.getByRole('button', { name: 'המשך' });
  await page.getByLabel('שם פרטי (חובה)').fill('פטי');
  await page.getByLabel('גיל (חובה, 16–99)').fill('25');
  const languages = page.getByRole('combobox', { name: 'שפות מדוברות' });
  await languages.fill('רוסית');
  await languages.press('Enter');
  await languages.press('Escape');
  await next.click();
  const area = page.getByRole('combobox', { name: 'חיפוש עיר או שכונה' });
  for (const typed of ['פלור', 'זכרון יעקב', 'חיפה']) {
    await area.fill(typed);
    await area.press('Enter');
  }
  await page.getByRole('button', { name: 'הסרת חיפה' }).click();
  await expect(area).toBeFocused();
  await next.click();
  await page.getByRole('radiogroup', { name: 'יש לי חיית מחמד' }).getByRole('radio', { name: 'כן' }).click();
  await page.getByRole('button', { name: 'חתול', exact: true }).click();
  await page.getByLabel('פירוט (לא חובה)').fill('רגוע מאוד');
  await page.getByRole('radio', { name: 'מעדיף/ה שלא' }).click();
  await next.click();
  for (const g of await page.getByRole('radiogroup').all()) await g.getByRole('radio').nth(2).click();
  await page.getByRole('button', { name: 'נוסע/ת לטייל' }).click();
  await page.getByRole('button', { name: /גיימינג/ }).click();
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/profile') && r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'סיום והתחלת הגילוי' }).click();
  expect((await saved).status()).toBe(200);

  await page.evaluate(() => localStorage.clear());
  await login();
  await page.goto('/#/me');
  await page.reload();
  await expect(page.getByText('יש חיית מחמד: חתול · רגוע מאוד')).toBeVisible();
  await expect(page.getByText('פלורנטין, תל אביב, זכרון יעקב')).toBeVisible();
  await expect(page.getByText('מעדיף/ה בלי חיות מחמד')).toBeVisible();
  await expect(page.getByText('נוסע/ת לטייל')).toBeVisible();

  // The same answers in English: the interface language changes texts and direction, never the stored values.
  await page.evaluate(() => localStorage.setItem('shutafit-lang', 'en'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByText('Has a pet: Cat')).toBeVisible();
  await expect(page.getByText('Florentin, Tel Aviv, זכרון יעקב')).toBeVisible();
  await expect(page.getByText('Going on a trip')).toBeVisible();
  await expect(page.getByText('Russian')).toBeVisible();
});
