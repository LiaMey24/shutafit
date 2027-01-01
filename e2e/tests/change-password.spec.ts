import { expect, test } from '@playwright/test';
import { join } from '../join';

test('a signed-in user changes the password from My Profile, and nothing keeps or logs it', async ({ browser }) => {
  test.setTimeout(180_000);
  const page = await join(browser, 'changer');
  const logged: string[] = [];
  page.on('console', (m) => logged.push(m.text()));
  await page.goto('/#/me');

  const open = page.getByRole('button', { name: 'שינוי סיסמה' });
  const current = page.getByLabel('סיסמה נוכחית', { exact: true });
  const password = page.getByLabel('סיסמה חדשה', { exact: true });
  const again = page.getByLabel('אימות סיסמה', { exact: true });
  const save = page.getByRole('button', { name: 'שמירת הסיסמה' });
  const alert = page.getByRole('form', { name: 'שינוי סיסמה' }).getByRole('alert');
  const sent = () => page.evaluate(() => (window as unknown as { e2ePasswordChange?: unknown }).e2ePasswordChange);
  const fill = async (a: string, b: string, c = b) => {
    await current.fill(a);
    await password.fill(b);
    await again.fill(c);
  };

  // Cancel closes the form, forgets what was typed and gives the focus back.
  await open.click();
  await expect(current).toBeFocused();
  await current.fill('Typed-then-dropped1');
  await page.getByRole('button', { name: 'ביטול' }).click();
  await expect(open).toBeFocused();
  await open.click();
  await expect(current).toHaveValue('');

  // The same rules as sign-up, and both copies must match.
  await expect(page.locator('#pw-rules').getByRole('listitem')).toHaveCount(4);
  await fill('Local-e2e-only', 'abcdefgh');
  await save.click();
  await expect(alert).toHaveText('הסיסמה לא עומדת בכל הדרישות.');
  await fill('Local-e2e-only', 'Brand-new-pass1', 'Brand-new-pass2');
  await save.click();
  await expect(page.getByText('הסיסמאות אינן זהות.')).toBeVisible();
  expect(await sent()).toBeUndefined();

  await fill('Wrong-pass1', 'Brand-new-pass1');
  await save.click();
  await expect(alert).toHaveText('הסיסמה הנוכחית שגויה.');
  await expect(current).toBeFocused();
  await expect(current).toHaveAttribute('aria-invalid', 'true');
  await expect(current).toHaveAccessibleDescription('הסיסמה הנוכחית שגויה.');
  await expect(save).toHaveAccessibleDescription(/מכל המכשירים האחרים/);

  await fill('Offline-pass1', 'Brand-new-pass1');
  await save.click();
  await expect(alert).toContainText('אין חיבור לשרת');

  // The current password is not held to the new rules.
  await fill('old pw', 'Brand-new-pass1');
  await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'הסיסמה שונתה' })).toBeFocused();
  expect(await sent()).toEqual({ currentPassword: 'old pw', newPassword: 'Brand-new-pass1', revokeOtherSessions: true });
  await expect(page.locator('input[type="password"]')).toHaveCount(0);

  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href]));
  for (const secret of ['Brand-new-pass', 'Wrong-pass1', 'Offline-pass1', 'Typed-then-dropped1', 'old pw']) {
    expect(stored).not.toContain(secret);
    expect(logged.join('\n')).not.toContain(secret);
  }

  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByRole('button', { name: 'Change password' }).click();
  await page.getByLabel('Current password', { exact: true }).fill('Wrong-pass1');
  await page.getByLabel('New password', { exact: true }).fill('Brand-new-pass1');
  await page.getByLabel('Confirm password', { exact: true }).fill('Brand-new-pass1');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByRole('form', { name: 'Change password' }).getByRole('alert')).toHaveText('The current password is wrong.');
  // No sideways scrolling on a narrow screen with the largest text.
  // Without this the text grows a few frames late (the reduced-motion CSS makes it a transition), and the width
  // could be read before it did.
  await page.addStyleTag({ content: '* { transition: none !important }' });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.context().close();
});
