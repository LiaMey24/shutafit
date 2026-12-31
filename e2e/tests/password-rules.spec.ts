import { expect, test, type Page } from '@playwright/test';

const text = {
  he: { password: 'סיסמה', newPassword: 'סיסמה חדשה', confirm: 'אימות סיסמה', rules: 'דרישות הסיסמה', error: 'הסיסמה לא עומדת בכל הדרישות.', length: 'לפחות 8 תווים', lower: 'אות קטנה', signUp: 'הרשמה', signIn: 'כניסה', save: 'שמירת הסיסמה' },
  en: { password: 'Password', newPassword: 'New password', confirm: 'Confirm password', rules: 'Password requirements', error: "The password doesn't meet all the requirements.", length: 'At least 8 characters', lower: 'lowercase', signUp: 'Sign up', signIn: 'Log in', save: 'Save password' },
};
// Each breaks exactly one rule.
const bad = ['Abcdefg', 'Abcd efgh', 'Abcdefgh א', 'abcdefgh', 'ABCDEFGH'];

const open = async (page: Page, lang: 'he' | 'en', url: string) => {
  await page.addInitScript((l) => localStorage.setItem('shutafit-lang', l), lang);
  await page.goto(url);
};
const metCount = (page: Page) => page.locator('#pw-rules [data-met="true"]');

for (const lang of ['he', 'en'] as const) {
  const t = text[lang];

  test(`sign-up lists the rules and refuses a password that breaks one (${lang})`, async ({ page }) => {
    await open(page, lang, '/#/login');
    await expect(page.locator('#pw-rules')).toHaveCount(0);
    await page.getByRole('button', { name: t.signUp, exact: true }).click();

    const password = page.getByLabel(t.password, { exact: true });
    const again = page.getByLabel(t.confirm, { exact: true });
    await expect(page.locator('#pw-rules').getByRole('listitem')).toHaveCount(4);
    await expect(metCount(page)).toHaveCount(0);
    // A screen reader hears every rule from the field, not only the list's title.
    await expect(password).toHaveAccessibleDescription(new RegExp(t.rules + '.*' + t.length + '.*' + t.lower));

    await page.locator('#name').fill('Pat');
    await page.locator('#email').fill(`rules-${lang}@example.test`);
    for (const value of bad) {
      await password.fill(value);
      await again.fill(value);
      await again.press('Enter');
      await expect(page.getByRole('alert')).toContainText(t.error);
      await expect(password).toBeFocused();
      await expect(password).toHaveAttribute('aria-invalid', 'true');
    }
    expect(await page.evaluate(() => localStorage.getItem('e2e-user'))).toBeNull();

    await password.fill('Abcdefgh');
    await expect(password).not.toHaveAttribute('aria-invalid');
    await expect(page.getByRole('alert')).toBeEmpty();
    await expect(metCount(page)).toHaveCount(4);
    await again.fill('Abcdefgh');
    await again.press('Enter');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('e2e-user'))).not.toBeNull();
  });

  test(`the reset screen applies the same rules (${lang})`, async ({ page }) => {
    await open(page, lang, '/?reset-password=1&token=good-token');
    const password = page.getByLabel(t.newPassword, { exact: true });
    const again = page.getByLabel(t.confirm, { exact: true });
    await expect(metCount(page)).toHaveCount(0);
    for (const value of bad) {
      await password.fill(value);
      await again.fill(value);
      await page.getByRole('button', { name: t.save }).click();
      await expect(page.getByRole('alert')).toContainText(t.error);
    }
    expect(await page.evaluate(() => localStorage.getItem('e2e-new-password'))).toBeNull();
  });

  test(`sign-in takes an older password that breaks the rules (${lang})`, async ({ page }) => {
    await open(page, lang, '/#/login');
    await page.locator('#email').fill(`old-${lang}@example.test`);
    await page.getByLabel(t.password, { exact: true }).fill('old pw');
    await page.getByRole('button', { name: t.signIn, exact: true }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('e2e-user'))).not.toBeNull();
  });
}
