import { expect, test, type Page } from '@playwright/test';

// The login stub asks for a code only for addresses that start with "verify-" or "taken-" (see neon.stub.ts).
const text = {
  he: {
    name: 'שם', email: 'אימייל', password: 'סיסמה', signUp: 'הרשמה', signInTab: 'התחברות', signIn: 'כניסה',
    title: 'אימות אימייל', code: 'קוד אימות', submit: 'אימות', resend: 'שליחת קוד חדש', resent: 'נשלח קוד חדש.', back: 'חזרה לטופס',
    empty: 'יש להזין את הקוד.', wrong: 'הקוד שגוי.', expired: 'הקוד פג תוקף. אפשר לבקש קוד חדש.', reset: 'איפוס סיסמה',
    other: /לחשבון עם הכתובת הזו יש סיסמה אחרת/,
  },
  en: {
    name: 'Name', email: 'Email', password: 'Password', signUp: 'Sign up', signInTab: 'Log in', signIn: 'Log in',
    title: 'Verify your email', code: 'Verification code', submit: 'Verify', resend: 'Send a new code', resent: 'A new code was sent.', back: 'Back to the form',
    empty: 'Enter the code.', wrong: 'The code is wrong.', expired: 'The code has expired. You can ask for a new one.', reset: 'Reset password',
    other: /the account with this address has a different password/,
  },
};
type Lang = keyof typeof text;

const open = async (page: Page, lang: Lang) => {
  await page.addInitScript((l) => localStorage.setItem('shutafit-lang', l), lang);
  await page.goto('/#/login');
};
const stored = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);

async function signUp(page: Page, lang: Lang, email: string) {
  const t = text[lang];
  await page.getByRole('button', { name: t.signUp, exact: true }).click();
  await page.getByLabel(t.name, { exact: true }).fill('Pat');
  await page.getByLabel(t.email, { exact: true }).fill(email);
  await page.locator('#password').fill('Long-enough-1');
  await page.locator('#password-confirm').fill('Long-enough-1');
  await page.getByRole('button', { name: t.signUp, exact: true }).click();
}

async function signIn(page: Page, lang: Lang, email: string) {
  const t = text[lang];
  await page.getByLabel(t.email, { exact: true }).fill(email);
  await page.locator('#password').fill('Long-enough-1');
  await page.getByRole('button', { name: t.signIn, exact: true }).click();
}

test('with verification off, sign-up and sign-in go straight in and no code is sent', async ({ page }) => {
  await open(page, 'he');
  await signUp(page, 'he', `plain-${Date.now()}@example.test`);
  await expect(page).toHaveURL(/onboarding/);
  expect(await stored(page, 'e2e-codes-sent')).toBeNull();

  await page.evaluate(() => localStorage.removeItem('e2e-user'));
  await page.goto('/?signed-out#/login'); // a new load, so that the app reads the storage again
  await signIn(page, 'he', `plain-in-${Date.now()}@example.test`);
  await expect(page).toHaveURL(/onboarding/);
  expect(await stored(page, 'e2e-codes-sent')).toBeNull();
});

for (const lang of ['he', 'en'] as const) {
  const t = text[lang];

  test(`sign-up waits for the code from the email (${lang})`, async ({ page }) => {
    await page.clock.install();
    await open(page, lang);
    const email = `verify-up-${lang}-${Date.now()}@example.test`;
    await signUp(page, lang, email);

    await expect(page.getByRole('heading', { level: 1, name: t.title })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    const code = page.getByLabel(t.code, { exact: true });
    await expect(code).toBeFocused();
    await expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    expect(await stored(page, 'e2e-user')).toBeNull();

    const submit = page.getByRole('button', { name: t.submit, exact: true });
    const alert = page.locator('#verify-error[role="alert"]');
    await submit.click();
    await expect(alert).toHaveText(t.empty);
    await code.fill('999999');
    await submit.click();
    await expect(alert).toHaveText(t.wrong);
    await expect(code).toHaveAttribute('aria-invalid', 'true');
    await code.fill('000000');
    await submit.click();
    await expect(alert).toHaveText(t.expired);

    // A new code can be asked for after a minute, not before.
    const resend = page.getByRole('button', { name: new RegExp(`^${t.resend}`) });
    await expect(resend).toHaveAttribute('aria-disabled', 'true');
    await resend.click({ force: true });
    expect(await stored(page, 'e2e-codes-sent')).toBe('1');
    await page.clock.fastForward('01:01');
    await expect(resend).toHaveAccessibleName(t.resend);
    await resend.click();
    await expect(page.getByRole('status').filter({ hasText: t.resent })).toBeVisible();
    expect(await stored(page, 'e2e-codes-sent')).toBe('2');
    await expect(resend).toHaveAttribute('aria-disabled', 'true');

    await code.fill('123 456'); // pasted with a space
    await expect(code).toHaveValue('123456');
    await submit.click();
    await expect(page).toHaveURL(/onboarding/);
    expect(await stored(page, 'e2e-user')).toContain(email);
  });
}

test('signing in to an unverified account sends a code and then enters', async ({ page }) => {
  await open(page, 'he');
  const email = `verify-in-${Date.now()}@example.test`;
  await signUp(page, 'he', email);
  await page.getByRole('button', { name: text.he.back }).click();
  await page.getByRole('button', { name: text.he.signInTab, exact: true }).last().click();
  await signIn(page, 'he', email);

  await expect(page.getByRole('heading', { level: 1, name: text.he.title })).toBeVisible();
  expect(await stored(page, 'e2e-codes-sent')).toBe('2'); // one at sign-up, one now
  await page.getByLabel(text.he.code, { exact: true }).fill('123456');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/onboarding/);
});

test('a code that could not be sent at sign-in can be asked for again at once', async ({ page }) => {
  const t = text.he;
  await open(page, 'he');
  const email = `verify-offline-${Date.now()}@example.test`;
  await signUp(page, 'he', email);
  await page.getByRole('button', { name: t.back }).click();
  // The form is back, and has the focus.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.getByRole('button', { name: t.signInTab, exact: true }).last().click();
  await signIn(page, 'he', email);

  const failed = page.getByRole('alert').filter({ hasText: 'אין חיבור לשרת' });
  await expect(failed).toBeVisible();
  await expect(page.getByText('לפני הכניסה צריך לאמת את הכתובת:')).toBeVisible();
  await expect(page.getByLabel(t.code, { exact: true })).toHaveAccessibleDescription(/אין חיבור לשרת/);
  await page.getByRole('button', { name: t.resend, exact: true }).click();
  await expect(failed).toHaveCount(0);
  await expect(page.getByText('יש להזין את הקוד שנשלח אל:')).toBeVisible();
});

test('when signing in fails after the code, the form says the address is verified', async ({ page }) => {
  const t = text.he;
  await open(page, 'he');
  await signUp(page, 'he', `verify-again-${Date.now()}@example.test`);
  await page.getByLabel(t.code, { exact: true }).fill('123456');
  await page.getByRole('button', { name: t.submit, exact: true }).click();
  await expect(page.getByText('האימייל אומת. אפשר להתחבר.')).toBeFocused();
  expect(await stored(page, 'e2e-user')).toBeNull();
  expect(await stored(page, 'shutafit-unchecked-code')).toBeNull();
});

for (const lang of ['he', 'en'] as const) {
  const t = text[lang];

  test(`an address someone else signed up is not entered with their password (${lang})`, async ({ page }) => {
    await page.clock.install();
    await open(page, lang);
    await signUp(page, lang, `taken-${lang}@example.test`);
    await expect(page.getByRole('heading', { level: 1, name: t.title })).toBeVisible();
    expect(await stored(page, 'e2e-codes-sent')).toBeNull(); // no code by itself, as for any taken address
    await page.clock.fastForward('01:01');
    await page.getByRole('button', { name: t.resend, exact: true }).click();
    await page.getByLabel(t.code, { exact: true }).fill('123456');
    await page.getByRole('button', { name: t.submit, exact: true }).click();

    await expect(page.getByText(t.other)).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(t.signInTab === 'Log in' ? 'Log in' : 'התחברות');
    expect(await stored(page, 'e2e-user')).toBeNull();
    await page.getByRole('link', { name: t.reset }).click();
    await expect(page).toHaveURL(/forgot-password/);
  });

  test(`the code step fits a narrow screen with large text (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await open(page, lang);
    await signUp(page, lang, `verify-large-${lang}-${Date.now()}-a-long-address@example.test`);
    await expect(page.getByRole('heading', { level: 1, name: t.title })).toBeVisible();
    await page.addStyleTag({ content: '* { transition: none !important }' });
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-size', '60px');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    // Six digits are not cut off inside the field.
    const code = page.getByLabel(t.code, { exact: true });
    await code.fill('123456');
    expect(await code.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}
