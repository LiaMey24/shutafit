import { expect, test } from '@playwright/test';

// A 1x1 PNG: enough for the picker to decode, crop and save a square JPEG.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('a saved profile picture can be adjusted again, and stays a single picture', async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();

  // Sign up and complete the questionnaire (isolated test stack, fake login).
  await page.goto('/');
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill('Adina');
  await page.getByLabel('אימייל').fill('adina@example.test');
  await page.getByLabel('סיסמה', { exact: true }).fill('local-e2e-only');
  await page.getByLabel('אימות סיסמה').fill('local-e2e-only');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await expect(page).toHaveURL(/onboarding/);
  await page.getByLabel('שם פרטי', { exact: true }).fill('Adina');
  await page.getByLabel('גיל (18+)').fill('25');
  const next = page.getByRole('button', { name: 'המשך' });
  await page.getByRole('button', { name: /גיימינג/ }).click(); // hobbies are on step 1
  await next.click();
  await page.getByRole('combobox', { name: 'חיפוש עיר או שכונה' }).fill('תל אביב');
  await page.keyboard.press('Enter');
  await next.click();
  await next.click();
  const groups = page.getByRole('radiogroup');
  for (let i = 0; i < (await groups.count()); i++) await groups.nth(i).getByRole('radio').nth(2).click();
  await page.getByRole('button', { name: 'סיום והתחלת הגילוי' }).click();
  await expect(page).toHaveURL(/discover/);

  // Add a picture in My Profile: choose a file, then save the crop.
  await page.goto('/#/me');
  await page.getByRole('button', { name: 'הוספת תמונת פרופיל' }).click();
  await expect(page.getByText('רק התמונה החתוכה נשמרת')).toBeVisible(); // the limit is explained before uploading
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: PIXEL });
  await expect(page.getByRole('heading', { name: 'מיקום וחיתוך' })).toBeVisible();
  await page.getByRole('button', { name: 'שמירת התמונה' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Adjust the saved picture: same crop editor, with the note about the saved crop, no second picture.
  await page.getByRole('button', { name: 'הצגה או החלפה של תמונת הפרופיל' }).click();
  await page.getByRole('button', { name: 'התאמת התמונה' }).click();
  await expect(page.getByRole('heading', { name: 'מיקום וחיתוך' })).toBeVisible();
  await expect(page.getByText('ההתאמה פועלת רק בתוך התמונה השמורה')).toBeVisible();
  await page.getByRole('button', { name: 'שמירת התמונה' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // It is still one picture, and it survives a reload.
  await page.reload();
  const images = page.locator('main img[src^="data:image/jpeg"]');
  await expect(images).toHaveCount(1);
});
