import { expect, test, type Page } from '@playwright/test';

/** Next month as the app stores it and shows it in Hebrew (computed, so the test does not go out of date). */
const nextMonth = (page: Page) =>
  page.evaluate(() => {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, he: d.toLocaleDateString('he-IL', { month: 'short', year: 'numeric' }) };
  });

// Answers given in the real screens must come back from the database after the local cache is gone.
test('questionnaire answers survive a login on another device', async ({ page, browser, request }) => {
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
  await page.getByRole('button', { name: 'אישה' }).click();
  await next.click();
  const month = await nextMonth(page);
  await page.getByLabel('מועד כניסה מבוקש').selectOption(month.key);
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
  await page.getByRole('button', { name: /גיימינג/ }).click();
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
  await expect(page.getByText('נוסע/ת לטייל')).toBeVisible();
  await expect(page.getByText(month.he)).toBeVisible();
  await expect(page.getByRole('img', { name: 'אירוח חברים: מדי פעם' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'ביקורי בן/בת זוג: מדי פעם' })).toBeVisible();
  // My Profile has no gender line: check the edit questionnaire.
  await page.goto('/#/onboarding');
  await expect(page.getByRole('button', { name: 'אישה' })).toHaveAttribute('aria-pressed', 'true');

  // Another user sees the move-in month. Their profile is made through the API: putting one on the device would race
  // the login sync, which saves its own state over it.
  const token = await request.post('http://127.0.0.1:3199/token', { data: { id: 'u-viewer', email: 'viewer@example.test' } });
  const headers = { Authorization: `Bearer ${(await token.json()).token}` };
  const call = (path: string, data: unknown) => request.put(`http://127.0.0.1:3198/api${path}`, { headers, data });
  await call('/me', { name: 'viewer' });
  const viewer = { name: 'Viewer', age: 25, occupation: '', bio: '', max_budget: 3000, areas: ['tlv'], cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3, social_battery: 3, weekend: ['trips'], hobbies: ['gaming'] };
  expect((await call('/profile', viewer)).status()).toBe(200);
  const other = await (await browser.newContext()).newPage();
  await other.goto('/#/login');
  await other.evaluate(() => localStorage.setItem('e2e-user', JSON.stringify({ id: 'u-viewer', email: 'viewer@example.test', name: 'viewer' })));
  // Load the page from scratch: a reload here can race the redirect to /login.
  await other.goto('about:blank');
  await other.goto('/#/profile/u-pet');
  await expect(other.getByText(month.he)).toBeVisible();

  await page.goto('/#/me');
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
