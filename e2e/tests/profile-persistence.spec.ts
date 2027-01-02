import { expect, test, type Page } from '@playwright/test';
import pg from '../../backend/node_modules/pg/lib/index.js';

// Everything a person answers must come back after logging out and in again, and a save must never be lost silently.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const PASSWORD = 'Local-e2e-only';

async function db<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e' });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
const row = (id: string) => db(async (c) => (await c.query('select * from profiles where id = $1', [id])).rows[0]);

/** The profile as the app holds it, in a fixed key order (toEqual ignores the order anyway). */
const me = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('shutafit-v1')!).state.me);
const next = (page: Page) => page.getByRole('button', { name: 'המשך' });
const areaBox = (page: Page) => page.getByRole('combobox', { name: 'חיפוש עיר או שכונה' });
const profileSaved = (page: Page) => page.waitForResponse((r) => r.url().endsWith('/api/profile') && r.request().method() === 'PUT' && r.ok());
const housingPencil = (page: Page) => page.getByRole('button', { name: 'עריכה: העדפות דיור' });
const logoutButton = (page: Page) => page.getByRole('button', { name: 'התנתקות', exact: true });

async function signUp(page: Page, name: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill(name);
  await page.getByLabel('אימייל').fill(`${name}@example.test`);
  await page.getByLabel('סיסמה', { exact: true }).fill(PASSWORD);
  await page.getByLabel('אימות סיסמה').fill(PASSWORD);
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await expect(page).toHaveURL(/onboarding/);
}

async function signIn(page: Page, name: string) {
  await page.goto('/#/login');
  await page.getByLabel('אימייל').fill(`${name}@example.test`);
  await page.getByLabel('סיסמה', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'כניסה', exact: true }).click();
}

async function logOutAndIn(page: Page, name: string) {
  await page.goto('/#/me');
  await logoutButton(page).click();
  await expect(page).toHaveURL(/welcome/);
  // Nothing of the profile stays on the device: what comes back is from the database.
  expect(await me(page)).toBeNull();
  await signIn(page, name);
  await page.goto('/#/me');
  await expect(page.getByRole('button', { name: 'עריכת פרופיל' })).toBeVisible();
}

/** The shortest way through the questionnaire. */
async function quickProfile(page: Page, name: string) {
  await signUp(page, name);
  await page.getByLabel('שם פרטי', { exact: true }).fill(name);
  await page.getByLabel('גיל (18+)').fill('27');
  await next(page).click();
  await areaBox(page).fill('חיפה');
  await areaBox(page).press('Enter');
  await next(page).click();
  await next(page).click();
  for (const g of await page.getByRole('radiogroup').all()) await g.getByRole('radio').nth(2).click();
  await page.getByRole('button', { name: 'סיום והתחלת הגילוי' }).click();
  await expect(page).toHaveURL(/discover/);
}

async function setBudget(page: Page, value: string) {
  await housingPencil(page).click();
  await page.locator('input[type=range]').fill(value);
  await page.getByRole('button', { name: 'שמירה', exact: true }).click();
}

test('every field and the picture come back after logout and login', async ({ page }) => {
  await signUp(page, 'everything');
  // Step 1: picture, details, languages, own practices, pet, hobbies, free text.
  await page.getByRole('button', { name: 'הוספת תמונת פרופיל' }).click();
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: PIXEL });
  await page.getByRole('button', { name: 'שמירת התמונה' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByLabel('שם פרטי', { exact: true }).fill('הכול');
  await page.getByLabel('גיל (18+)').fill('31');
  await page.getByRole('button', { name: 'אישה' }).click();
  await page.getByLabel('עיסוק').fill('סטודנטית');
  const languages = page.getByRole('combobox', { name: 'שפות מדוברות' });
  await languages.fill('רוסית');
  await languages.press('Enter');
  await languages.press('Escape');
  for (const g of await page.getByRole('radiogroup').all()) await g.getByRole('radio', { name: 'כן' }).click();
  await page.getByRole('button', { name: 'חתול', exact: true }).click();
  await page.getByLabel('פירוט (לא חובה)').fill('רגוע מאוד');
  await page.getByRole('button', { name: /גיימינג/ }).click();
  await page.getByLabel('כמה מילים על עצמך').fill('קצת עליי');
  await next(page).click();
  // Step 2: move-in month, housing, budget, areas.
  const month = page.getByLabel('מועד כניסה מבוקש');
  await month.selectOption({ index: 3 });
  const moveIn = await month.inputValue();
  await page.getByLabel('כמה שותפים נוספים? (לא חובה)').selectOption('4+');
  await page.getByLabel('סוג המגורים (לא חובה)').selectOption('sharedStudio');
  await page.locator('input[type=range]').fill('4600');
  await areaBox(page).fill('חיפה');
  await areaBox(page).press('Enter');
  await next(page).click();
  // Step 3: smoking, pets, Shabbat, kosher, vegetarian, vegan. The choices run from level 4 to level 1.
  const scales = await page.getByRole('radiogroup').all();
  for (const [i, choice] of [3, 2, 3, 0, 2, 0].entries()) await scales[i].getByRole('radio').nth(choice).click();
  await page.getByRole('checkbox', { name: 'חובה אצל השותף/ה' }).check();
  await next(page).click();
  // Step 4: a different position on every scale.
  for (const [i, g] of (await page.getByRole('radiogroup').all()).entries()) await g.getByRole('radio').nth(i % 5).click();
  const saved = profileSaved(page);
  await page.getByRole('button', { name: 'סיום והתחלת הגילוי' }).click();
  await saved;
  await expect(page).toHaveURL(/discover/);

  const before = await me(page);
  expect(before).toMatchObject({
    name: 'הכול',
    age: 31,
    gender: 'f',
    occupation: 'סטודנטית',
    bio: 'קצת עליי',
    languages: ['ru'],
    moveIn,
    roommateCount: '4+',
    housingType: 'sharedStudio',
    roommatePrefs: { smoking: 1, pets: 2, shabbat: 1, kosher: 4, vegetarianKitchen: 2, veganKitchen: 4 },
    conditionPrefs: { shabbat: 'excluded' },
    filters: { maxBudget: 4600, areas: ['haifa'], smokes: true, hasPet: true, petTypes: ['cat'], petDetails: 'רגוע מאוד', keepsKosher: true, kosherIsDealBreaker: true, keepsShabbat: true, okWithSmoker: false, petAttitude: 'preferNot' },
    personality: { hobbies: ['gaming'] },
  });
  expect(before.photo).toMatch(/^data:image\/jpeg;base64,/);
  expect([...before.lifestyle].sort()).toEqual(['vegan', 'vegetarian']);

  // A column that sign-up fills but the app forgets to send would be empty here. The others are no longer asked.
  const stored = await row('u-everything');
  const retired = ['sleep', 'weekend_home', 'hosts_partners', 'weekend', 'shows', 'music'];
  const empty = Object.entries(stored).filter(([k, v]) => !retired.includes(k) && (v === null || v === '' || (Array.isArray(v) && !v.length))).map(([k]) => k);
  expect(empty).toEqual([]);

  await logOutAndIn(page, 'everything');
  expect(await me(page)).toEqual(before);
});

test('an old profile keeps its answers, and the edited ones, after logout and login', async ({ page }) => {
  // As saved before gender, move-in month, the partner question, the scales and the housing questions.
  await db(async (c) => {
    await c.query(`select set_config('request.jwt.claims', '{"sub":"u-veteran"}', false)`);
    await c.query("insert into app_users (id, email, display_name) values ('u-veteran', 'veteran@example.test', 'veteran')");
    await c.query(`insert into profiles (id, owner_user_id, is_demo, name, age, occupation, bio, max_budget, areas, smokes, cleanliness, sleep, presence, guests, noise, social_battery, weekend, hobbies, shows, music)
      values ('u-veteran', 'u-veteran', false, 'ותיקה', 30, 'מורה', 'כאן מזמן', 2500, '{haifa}', true, 2, 3, 4, 5, 1, 2, '{trips}', '{writing,cooking}', '{comedy}', '{rock}')`);
  });
  await signIn(page, 'veteran');
  await page.goto('/#/me');
  await page.getByRole('button', { name: 'עריכת פרופיל' }).click();
  await page.getByRole('button', { name: 'אישה' }).click();
  await next(page).click();
  await page.getByLabel('מועד כניסה מבוקש').selectOption({ index: 2 });
  await page.locator('input[type=range]').fill('5200');
  await next(page).click();
  await page.getByRole('radiogroup', { name: 'חיות מחמד' }).getByRole('radio').nth(2).click();
  await next(page).click();
  const save = page.getByRole('button', { name: 'שמירה', exact: true });
  await expect(save).toBeDisabled(); // the partner question did not exist yet
  await page.getByRole('radiogroup', { name: 'אירוח בני זוג' }).getByRole('radio').nth(4).click();
  const saved = profileSaved(page);
  await save.click();
  await saved;

  const before = await me(page);
  await logOutAndIn(page, 'veteran');
  const after = await me(page);
  expect(after).toEqual(before);
  expect(after).toMatchObject({
    gender: 'f',
    bio: 'כאן מזמן',
    occupation: 'מורה',
    filters: { maxBudget: 5200, smokes: true, petAttitude: 'preferNot' },
    habits: { cleanliness: 2, presence: 4, guests: 5, noise: 1 },
    personality: { socialBattery: 2, weekend: ['trips'], hobbies: ['cooking', 'writing'], shows: ['comedy'], music: ['rock'] },
  });
  expect(after.habits.partner).toBeGreaterThan(0);
  expect(after.moveIn).toMatch(/^\d{4}-\d{2}$/);
});

test('a save that fails is shown, kept and sent again, and logging out asks first', async ({ page }) => {
  await quickProfile(page, 'offline');
  await page.goto('/#/me');
  await page.route('**/api/profile', (route) => route.abort());
  await setBudget(page, '5900');
  const warning = page.getByText('השינויים בפרופיל עדיין לא נשמרו. ננסה שוב אוטומטית.');
  await expect(warning).toBeVisible();

  // A reload loads the old answers from the database: the unsaved change stays.
  await page.reload();
  await expect(warning).toBeVisible();
  expect((await me(page)).filters.maxBudget).toBe(5900);

  await logoutButton(page).click();
  const dialog = page.getByRole('dialog', { name: 'יש שינויים שלא נשמרו' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'להישאר' }).click();
  expect((await me(page)).filters.maxBudget).toBe(5900);

  // Also when the person goes elsewhere while logging out is still trying.
  await page.route('**/api/profile', async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.abort();
  });
  await logoutButton(page).click();
  await page.getByRole('link', { name: 'גילוי' }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'להישאר' }).click();

  await page.unroute('**/api/profile');
  await page.getByRole('button', { name: 'ניסיון נוסף' }).click();
  await expect(warning).toHaveCount(0);
  expect((await row('u-offline')).max_budget).toBe(5900);
});

test('logging out waits for saves that are still on their way', async ({ page }) => {
  await quickProfile(page, 'slow');
  await page.goto('/#/me');
  await page.route('**/api/profile', async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await setBudget(page, '5700');
  await setBudget(page, '5600'); // waits behind the first one
  await logoutButton(page).click();
  await expect(page).toHaveURL(/welcome/);
  expect((await row('u-slow')).max_budget).toBe(5600);
});

test('a failed load at login offers to retry, not an empty questionnaire over the stored profile', async ({ page }) => {
  await quickProfile(page, 'noload');
  await page.goto('/#/me');
  await logoutButton(page).click();
  await expect(page).toHaveURL(/welcome/);

  await page.route('**/api/state', (route) => route.abort());
  await signIn(page, 'noload');
  await expect(page.getByRole('heading', { name: 'לא הצלחנו לטעון את הפרופיל' })).toBeVisible();
  await page.goto('/#/onboarding');
  await expect(page.getByLabel('שם פרטי', { exact: true })).toHaveCount(0);

  // Also on a reload, without the splash covering the screen until its 8 s cap.
  await page.reload();
  await page.getByRole('button', { name: 'לטעון שוב' }).click({ trial: true, timeout: 7000 });

  await page.unroute('**/api/state');
  await page.getByRole('button', { name: 'לטעון שוב' }).click();
  await page.goto('/#/me');
  await expect(page.getByRole('heading', { level: 2, name: /noload/ })).toBeVisible();
});

test('a window left open never saves into the account that logged in after it', async ({ page, context }) => {
  await quickProfile(page, 'leftopen');
  await page.goto('/#/me');
  await page.route('**/api/profile', (route) => route.abort());
  await setBudget(page, '5900');
  await expect(page.getByText('השינויים בפרופיל עדיין לא נשמרו. ננסה שוב אוטומטית.')).toBeVisible();

  // The session ends and somebody else signs up in the same browser, in another tab.
  const other = await context.newPage();
  await other.goto('/');
  await other.evaluate(() => ['e2e-user', 'shutafit-v1'].forEach((key) => localStorage.removeItem(key)));
  await quickProfile(other, 'nextperson');
  const stored = await row('u-nextperson');

  // The old tab is still open, and tries again by itself.
  await page.unroute('**/api/profile');
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('לא הצלחנו לאמת את ההתחברות', { exact: false })).toBeVisible();
  expect(await row('u-nextperson')).toEqual(stored);
});
