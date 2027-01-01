import { expect, test } from '@playwright/test';

test('the password can be shown and hidden with the keyboard', async ({ page }) => {
  await page.goto('/#/login');
  const field = page.locator('#password');
  await field.fill('secret-123');
  await expect(field).toHaveAttribute('type', 'password');
  await field.press('Tab');
  await page.keyboard.press('Enter');
  await expect(field).toHaveAttribute('type', 'text');
  await expect(page.getByRole('button', { name: 'הסתרת הסיסמה' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(field).toHaveAttribute('type', 'password');
  await expect(field).toHaveValue('secret-123');
});
