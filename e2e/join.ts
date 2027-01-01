import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';

/** Signs up a new person, fills the questionnaire and ends on Discover. */
export async function join(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('/');
  await expect(page).toHaveTitle(/ברוכים הבאים/);
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill(name);
  await page.getByLabel('אימייל').fill(`${name}@example.test`);
  await page.getByLabel('סיסמה', { exact: true }).fill('Local-e2e-only');
  await page.getByLabel('אימות סיסמה').fill('Local-e2e-only');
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

const PROFILE = { age: 25, max_budget: 3000, areas: ['tlv'], cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3, social_battery: 3, weekend: ['couch'] };

/** An account driven through the API alone. For a name that has joined in a browser, it is that same account. */
export async function account(request: APIRequestContext, name: string) {
  const res = await request.post('http://127.0.0.1:3199/token', { data: { id: `u-${name}`, email: `${name}@example.test` } });
  const headers = { Authorization: `Bearer ${(await res.json()).token}` };
  const call = (method: string, path: string, data?: unknown) => request.fetch(`http://127.0.0.1:3198/api${path}`, { method, headers, data });
  await call('PUT', '/me', { name });
  expect((await call('PUT', '/profile', { ...PROFILE, name })).status()).toBe(200);
  const json = async (method: string, path: string, data?: unknown) => (await (await call(method, path, data)).json()) as Record<string, any>;
  const like = (to: string) => json('PUT', `/swipes/u-${to}`, { direction: 'like', checkMutual: true });
  const send = (to: string, body: string) => call('POST', '/messages', { id: crypto.randomUUID(), peerId: `u-${to}`, body, sentAt: new Date().toISOString() });
  return { call, json, like, send };
}
