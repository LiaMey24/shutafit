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
  await page.getByLabel('גיל (חובה, 18–99)').fill('25');
  const languages = page.getByRole('combobox', { name: 'שפות מדוברות' });
  await languages.fill('רוסית');
  await languages.press('Enter');
  await languages.press('Escape');
  await page.getByRole('radiogroup', { name: 'יש לי חיית מחמד' }).getByRole('radio', { name: 'כן' }).click();
  await page.getByRole('button', { name: 'חתול', exact: true }).click();
  await page.getByLabel('פירוט (לא חובה)').fill('רגוע מאוד');
  await page.getByRole('radiogroup', { name: 'אני טבעוני/ת' }).getByRole('radio', { name: 'כן' }).click();
  await page.getByRole('button', { name: /גיימינג/ }).click(); // hobbies are on step 1
  await next.click();
  const area = page.getByRole('combobox', { name: 'חיפוש עיר או שכונה' });
  for (const typed of ['פלור', 'זכרון יעקב', 'חיפה']) {
    await area.fill(typed);
    await area.press('Enter');
  }
  await page.getByRole('button', { name: 'הסרת חיפה' }).click();
  await expect(area).toBeFocused();
  await next.click();
  const scale = (name: string) => page.getByRole('radiogroup', { name, exact: true });
  await scale('חיות מחמד').getByRole('radio', { name: 'מעדיף/ה שלא' }).click();
  await scale('מטבח טבעוני').getByRole('radio', { name: 'לא מתאים לי' }).click();
  await next.click();
  for (const g of await page.getByRole('radiogroup').all()) await g.getByRole('radio').nth(2).click();
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/profile') && r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'סיום והתחלת הגילוי' }).click();
  expect((await saved).status()).toBe(200);

  // Personality is not asked at sign-up: it is added in My Profile.
  const write = () => page.waitForResponse((r) => r.url().endsWith('/api/profile') && r.request().method() === 'PUT');
  await page.goto('/#/me');
  await page.getByRole('button', { name: 'עריכה: אישיות ותחומי עניין' }).click();
  await page.getByRole('button', { name: 'נוסע/ת לטייל' }).click();
  const written = write();
  await page.getByRole('button', { name: 'שמירה', exact: true }).click();
  expect((await written).status()).toBe(200);

  await page.evaluate(() => localStorage.clear());
  await login();
  await page.goto('/#/me');
  await page.reload();
  await expect(page.getByText('יש חיית מחמד: חתול · רגוע מאוד')).toBeVisible();
  await expect(page.getByText('פלורנטין, תל אביב, זכרון יעקב')).toBeVisible();
  await expect(page.getByText('מעדיף/ה בלי חיות מחמד')).toBeVisible();
  // The step 3 scales come back from the database.
  await expect(page.locator('dl div').filter({ hasText: 'מטבח טבעוני' })).toContainText('לא מתאים לי');
  await expect(page.getByText('נוסע/ת לטייל')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'טבעוני/ת' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'אירוח חברים: מדי פעם' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'אירוח בני זוג: תלוי' })).toBeVisible();

  // The same answers in English: the interface language changes texts and direction, never the stored values.
  await page.evaluate(() => localStorage.setItem('shutafit-lang', 'en'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByText('Has a pet: Cat')).toBeVisible();
  await expect(page.getByText('Florentin, Tel Aviv, זכרון יעקב')).toBeVisible();
  await expect(page.getByText('Going on a trip')).toBeVisible();
  await expect(page.getByText('Russian')).toBeVisible();
});

test('only ages 18-99 are accepted, and a saved profile with another age is asked again', async ({ page }) => {
  await page.goto('/#/login');
  await page.evaluate(() => localStorage.setItem('e2e-user', JSON.stringify({ id: 'u-age', email: 'age@example.test', name: 'age' })));
  await page.goto('/#/onboarding');
  await page.reload();
  const next = page.getByRole('button', { name: 'המשך' });
  const age = page.getByLabel('גיל (חובה, 18–99)');
  const error = page.getByText('השימוש ב-Shutafit הוא מגיל 18 עד 99');
  await page.getByLabel('שם פרטי (חובה)').fill('נועה');
  await expect(next).toBeDisabled(); // empty
  for (const bad of ['17', '100', '25.5', '-20']) {
    await age.fill(bad);
    await age.blur();
    await expect(error).toBeVisible();
    await expect(next).toBeDisabled();
  }
  for (const good of ['18', '99']) {
    await age.fill(good);
    await expect(error).toHaveCount(0);
    await expect(next).toBeEnabled();
  }

  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('shutafit-v1')!);
    const answer = { cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3 };
    const filters = { maxBudget: 3000, areas: ['tlv'], smokes: false, okWithSmoker: false, hasPet: false, okWithPet: true, keepsKosher: false, kosherIsDealBreaker: false, keepsShabbat: false, shabbatIsDealBreaker: false };
    saved.state.me = { id: 'me', name: 'Old', age: 16, occupation: '', bio: '', filters, habits: answer, personality: { socialBattery: 3, weekend: ['trips'], hobbies: ['gaming'], shows: [], music: [] } };
    localStorage.setItem('shutafit-v1', JSON.stringify(saved));
    localStorage.setItem('shutafit-lang', 'en');
  });
  await page.goto('/#/discover');
  await page.reload();
  await expect(page).toHaveURL(/onboarding/);
  await expect(page.getByRole('alert').getByText('Shutafit is for ages 18 to 99')).toBeVisible();
  await expect(page.getByRole('spinbutton')).toHaveValue('16');
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
});
