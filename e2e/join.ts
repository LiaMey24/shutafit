import { expect, type Browser, type Page } from '@playwright/test';

/** Signs up a new person, fills the questionnaire and ends on Discover. */
export async function join(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('/');
  await expect(page).toHaveTitle(/ברוכים הבאים/);
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill(name);
  await page.getByLabel('אימייל').fill(`${name}@example.test`);
  await page.getByLabel('סיסמה', { exact: true }).fill('local-e2e-only');
  await page.getByLabel('אימות סיסמה').fill('local-e2e-only');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();

  await expect(page).toHaveURL(/onboarding/); // a new account goes straight to the questionnaire, not back to the landing page
  await page.getByLabel('שם פרטי', { exact: true }).fill(name);
  const age = page.getByLabel('גיל (18+)');
  const next = page.getByRole('button', { name: 'המשך' });
  await age.fill('17');
  await expect(next).toBeDisabled();
  await age.fill('18'); // the youngest age the database accepts; the rest of the test needs the profile to be saved
  await expect(next).toBeEnabled();
  await page.getByRole('button', { name: /גיימינג/ }).click(); // hobbies are on step 1
  await next.click();
  await page.getByRole('combobox', { name: 'חיפוש עיר או שכונה' }).fill('תל אביב');
  await page.keyboard.press('Enter');
  await next.click();
  await next.click(); // step 3: the preference scales keep their defaults
  const groups = page.getByRole('radiogroup');
  await expect(groups).toHaveCount(6); // the six everyday scenarios
  for (let i = 0; i < 6; i++) await groups.nth(i).getByRole('radio').nth(2).click();
  await page.getByRole('button', { name: 'סיום והתחלת הגילוי' }).click();
  await expect(page).toHaveURL(/discover/);
  return page;
}
