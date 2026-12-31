import { expect, test, type Page } from '@playwright/test';

const text = {
  he: { password: 'סיסמה', newPassword: 'סיסמה חדשה', confirm: 'אימות סיסמה', show: 'הצגת אימות הסיסמה', mismatch: 'הסיסמאות אינן זהות.', signUp: 'הרשמה', signIn: 'התחברות', save: 'שמירת הסיסמה' },
  en: { password: 'Password', newPassword: 'New password', confirm: 'Confirm password', show: 'Show password confirmation', mismatch: "The passwords don't match.", signUp: 'Sign up', signIn: 'Log in', save: 'Save password' },
};

const open = async (page: Page, lang: 'he' | 'en', url: string) => {
  await page.addInitScript((l) => localStorage.setItem('shutafit-lang', l), lang);
  await page.goto(url);
};

for (const lang of ['he', 'en'] as const) {
  const t = text[lang];

  test(`sign-up is not sent until both passwords are identical (${lang})`, async ({ page }) => {
    await open(page, lang, '/#/login');
    // Sign-in has one field.
    await expect(page.locator('input[autocomplete="current-password"]')).toHaveCount(1);
    await expect(page.getByLabel(t.confirm, { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: t.signUp, exact: true }).click();

    await page.locator('#name').fill('Pat');
    await page.locator('#email').fill(`confirm-${lang}@example.test`);
    await page.getByLabel(t.password, { exact: true }).fill('long-enough-1');
    const again = page.getByLabel(t.confirm, { exact: true });
    const message = page.getByText(t.mismatch);
    // Nothing while typing, nor when going to the field's own show button.
    await again.pressSequentially('long-en');
    await expect(message).toHaveCount(0);
    await page.getByRole('button', { name: t.show }).click();
    await expect(again).toBeFocused();
    await expect(message).toHaveCount(0);
    await page.locator('button[aria-controls="password-confirm"]').click();
    await expect(again).toHaveAttribute('type', 'password');
    await again.press('Tab');
    await expect(page.getByRole('button', { name: t.show })).toBeFocused();
    await expect(message).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(message).toBeVisible();
    await expect(again).toHaveAttribute('aria-invalid', 'true');
    await expect(again).toHaveAccessibleDescription(t.mismatch);

    // Going to sign-in and back empties the second field.
    await page.getByRole('button', { name: t.signIn, exact: true }).last().click();
    await page.getByRole('button', { name: t.signUp, exact: true }).click();
    await expect(again).toHaveValue('');
    await expect(message).toHaveCount(0);

    // Typing again clears it; sending shows it again, focuses the field and signs nobody up.
    await again.fill('long-enough-2');
    await expect(message).toHaveCount(0);
    await again.press('Enter');
    await expect(message).toBeVisible();
    await expect(again).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('e2e-user'))).toBeNull();

    await again.fill('long-enough-1');
    await again.press('Enter');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('e2e-user'))).not.toBeNull();
  });

  test(`a new password is not saved until both are identical (${lang})`, async ({ page }) => {
    await open(page, lang, '/?reset-password=1&token=good-token');
    const first = page.getByLabel(t.newPassword, { exact: true });
    const again = page.getByLabel(t.confirm, { exact: true });
    await first.fill('long-enough-1');
    await again.fill('long-enough-2');
    await page.getByRole('button', { name: t.save }).click();
    await expect(page.getByText(t.mismatch)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('e2e-new-password'))).toBeNull();

    // Fixing the first field works too.
    await first.fill('long-enough-2');
    await expect(page.getByText(t.mismatch)).toHaveCount(0);
    await page.getByRole('button', { name: t.save }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('e2e-new-password'))).toBe('long-enough-2');
  });
}
