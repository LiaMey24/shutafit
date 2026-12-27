import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

// A write that fails must be shown, kept over a reload, and sent once the server answers again.
const profile = (name: string) => ({
  name, age: 25, occupation: '', bio: '', max_budget: 3000, areas: ['tlv'], cleanliness: 3, sleep: 3, presence: 3, guests: 3, partner: 3, noise: 3,
  social_battery: 3, weekend: ['couch'], hobbies: ['gaming'],
});

async function user(request: APIRequestContext, name: string) {
  const res = await request.post('http://127.0.0.1:3199/token', { data: { id: `u-${name}`, email: `${name}@example.test` } });
  const headers = { Authorization: `Bearer ${(await res.json()).token}` };
  const call = (method: string, path: string, data?: unknown) => request.fetch(`http://127.0.0.1:3198/api${path}`, { method, headers, data });
  await call('PUT', '/me', { name });
  expect((await call('PUT', '/profile', profile(name))).status()).toBe(200);
  return call;
}

async function open(page: Page, name: string, path: string) {
  await page.goto('/#/login');
  await page.evaluate((n) => localStorage.setItem('e2e-user', JSON.stringify({ id: `u-${n}`, email: `${n}@example.test`, name: n })), name);
  // Load the page from scratch: a reload here can race the redirect to /login and end up on Discover.
  await page.goto('about:blank');
  await page.goto(`/#${path}`);
}

const banner = (page: Page) => page.getByText('השינויים עוד לא נשמרו. ננסה שוב אוטומטית.');

test('a profile edit that fails is shown, survives a reload and is saved later', async ({ page, request }) => {
  const call = await user(request, 'fs1');
  await open(page, 'fs1', '/me');
  await expect(page.getByRole('heading', { name: 'fs1, 25' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);

  await page.route('**/api/profile', (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fallback()
      : route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, json: { error: 'server error' } }),
  );
  await page.getByRole('button', { name: 'עריכת פרופיל', exact: true }).click();
  await page.getByLabel('שם פרטי (חובה)').fill('שם חדש');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'המשך' }).click();
  await page.getByRole('button', { name: 'שמירה' }).click();
  await expect(banner(page)).toBeVisible();
  // The questionnaire waits for the database and says so itself too, so a second failed attempt is not silent.
  await expect(page).toHaveURL(/onboarding/);
  await expect(page.getByText('לא הצלחנו לשמור את הפרופיל')).toBeVisible();

  await page.goto('/#/me');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'שם חדש, 25' })).toBeVisible();
  await expect(banner(page)).toBeVisible();
  expect((await (await call('GET', '/state')).json()).profile.name).toBe('fs1');

  await page.unroute('**/api/profile');
  await page.getByRole('button', { name: 'לנסות עכשיו' }).click();
  await expect(banner(page)).toHaveCount(0);
  expect((await (await call('GET', '/state')).json()).profile.name).toBe('שם חדש');
});

test('a message whose answer is lost is sent again, and stored once', async ({ page, request }) => {
  const [a, b] = [await user(request, 'fs2'), await user(request, 'fs3')];
  await a('PUT', '/swipes/u-fs3', { direction: 'like' });
  await b('PUT', '/swipes/u-fs2', { direction: 'like', checkMutual: true });
  await open(page, 'fs2', '/chat/u-fs3');

  let posts = 0;
  await page.route('**/api/messages', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    if (++posts > 1) return route.continue();
    await route.fetch(); // The server stores it, but the answer never reaches the page.
    await route.abort();
  });
  const input = page.getByLabel('כתבו הודעה...');
  await input.fill('נשלח פעם אחת');
  await page.getByRole('button', { name: 'שליחה' }).click();
  await expect(banner(page)).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  expect(posts).toBeGreaterThan(1);

  const { messages } = await (await a('GET', '/state')).json();
  expect(messages.map((m: { body: string }) => m.body)).toEqual(['נשלח פעם אחת']);
  await expect(page.getByRole('log').getByText('נשלח פעם אחת')).toHaveCount(1);
});

test('a tab left open reloads when the account signs out in another tab', async ({ page, context, request }) => {
  await user(request, 'fs4');
  await open(page, 'fs4', '/me');
  await expect(page.getByRole('heading', { name: 'fs4, 25' })).toBeVisible();

  const other = await context.newPage();
  await other.goto('/#/me');
  const reloaded = page.waitForEvent('load', { timeout: 10_000 });
  await other.getByRole('button', { name: 'התנתקות' }).click();
  await expect(other).toHaveURL(/welcome/);

  await reloaded;
  await expect(page).toHaveURL(/login/);
});

test('signing out with unsaved changes asks first, and the banner does not cover the page title', async ({ page, request }) => {
  await user(request, 'fs5');
  await open(page, 'fs5', '/me');
  await expect(page.getByRole('heading', { name: 'fs5, 25' })).toBeVisible();
  await page.route('**/api/profile', (route) => (route.request().method() === 'PUT' ? route.abort() : route.fallback()));
  await page.getByRole('button', { name: 'עריכה: שפות מדוברות' }).click();
  await page.getByRole('button', { name: 'שמירה' }).click();
  await expect(banner(page)).toBeVisible();

  const signOut = page.getByRole('button', { name: 'התנתקות' });
  await signOut.scrollIntoViewIfNeeded();
  const title = await page.getByRole('heading', { level: 1 }).boundingBox();
  const message = await banner(page).boundingBox();
  expect(title!.y).toBeGreaterThan(message!.y + message!.height);
  // The banner keeps clear of the theme button, which sits at the end side (left in Hebrew).
  const theme = await page.getByRole('button', { name: 'מעבר למצב כהה' }).first().boundingBox();
  expect(message!.x).toBeGreaterThanOrEqual(theme!.x + theme!.width);

  await signOut.click();
  const dialog = page.getByRole('dialog', { name: 'להתנתק עם שינויים שלא נשמרו?' });
  await dialog.getByRole('button', { name: 'ביטול' }).click();
  await expect(page).toHaveURL(/#\/me$/);
  await signOut.click();
  await dialog.getByRole('button', { name: 'להתנתק', exact: true }).click();
  await expect(page).toHaveURL(/welcome/);
});

test('a tab on the login screen does not carry an expired account into the next one', async ({ page, context, request }) => {
  await user(request, 'fs8');
  await open(page, 'fs8', '/me');
  await expect(page.getByRole('heading', { name: 'fs8, 25' })).toBeVisible();
  // The login expires: the data stays on the device and the tab shows the login screen.
  await page.evaluate(() => localStorage.removeItem('e2e-user'));
  await page.reload();
  await expect(page).toHaveURL(/login/);

  // Someone else signs in on another tab, then signs in here too.
  const other = await context.newPage();
  await open(other, 'fs9', '/me');
  await expect(other).toHaveURL(/onboarding/);
  await page.getByLabel('אימייל').fill('fs9@example.test');
  await page.getByLabel('סיסמה').fill('local-e2e-only');
  await page.getByRole('button', { name: 'כניסה', exact: true }).click();
  await expect(page).toHaveURL(/onboarding/);
  await expect(page.getByLabel('שם פרטי (חובה)')).toHaveValue('');

  const res = await request.post('http://127.0.0.1:3199/token', { data: { id: 'u-fs9', email: 'fs9@example.test' } });
  const state = await request.get('http://127.0.0.1:3198/api/state', { headers: { Authorization: `Bearer ${(await res.json()).token}` } });
  expect((await state.json()).profile).toBeNull();
});
