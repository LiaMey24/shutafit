// Screens download when first opened. These tests hold a screen's code back to see what happens meanwhile.
import { expect, test, type Page } from '@playwright/test';
import { join } from '../join';

/** Holds requests for one screen's code until the returned function is called. */
async function hold(page: Page, screen: string) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route(`**/src/screens/${screen}.tsx*`, async (route) => {
    await gate;
    await route.continue();
  });
  return release;
}
/** Likes a demo profile (they always like back here). The top card may be a real test user, who does not. */
async function likeDemo(page: Page) {
  await page.goto('/#/profile/d2');
  await page.getByRole('button', { name: 'מתאים לי', exact: true }).click();
}
const splash = (page: Page) => page.locator('div.fixed.inset-0.z-\\[90\\]');

test('focus waits on the loading screen and then moves to its heading', async ({ page }) => {
  const release = await hold(page, 'Login');
  await page.goto('/');
  await expect(splash(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await expect(page.locator('[data-screen-loading]')).toHaveText('טוען...');
  await expect(page.getByRole('status').filter({ hasText: 'טוען...' })).toHaveCount(1); // announced once
  await expect(page.locator('main#main')).toBeFocused();
  await expect(page).toHaveTitle('התחברות והרשמה | Shutafit');
  release();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('the brand splash stays until the first screen has arrived', async ({ page }) => {
  const release = await hold(page, 'Privacy');
  await page.goto('/#/privacy');
  await page.waitForTimeout(5000); // longer than the splash takes when ready, shorter than its 8 s cap
  await expect(splash(page)).toHaveCount(1);
  release();
  await expect(splash(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('a screen whose code cannot be downloaded shows the crash screen with a reload button', async ({ page }) => {
  await page.route('**/src/screens/Privacy.tsx*', (route) => route.abort());
  await page.goto('/#/privacy');
  await expect(page.getByRole('button', { name: 'טעינה מחדש' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

// Two sign-ups and several held screens take longer than the other tests.
test.describe.configure({ timeout: 180_000 });

test('signed in: the splash waits, the bottom bar stays, focus is left alone, and a match dialog lets go', async ({ browser }) => {
  const page = await join(browser, 'lazy');
  const main = page.locator('main#main');
  await page.addInitScript(() => (Math.random = () => 0)); // demo profiles always like back

  const discover = await hold(page, 'Discover');
  await page.reload();
  await page.waitForTimeout(5000);
  await expect(splash(page)).toHaveCount(1);
  discover();
  await expect(splash(page)).toHaveCount(0);

  // A tab's screen: the bar stays, and focus the person moved is not pulled away.
  const matches = await hold(page, 'Matches');
  await page.getByRole('link', { name: 'התאמות' }).click();
  await expect(page.locator('[data-screen-loading]')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'ניווט ראשי' })).toBeVisible();
  const menu = page.getByRole('button', { name: 'תפריט נגישות' });
  await menu.focus();
  matches();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(menu).toBeFocused();

  // From the match screen to a chat that is still downloading.
  const chat = await hold(page, 'Chat');
  await likeDemo(page);
  await page.getByRole('dialog').getByRole('button', { name: 'שליחת הודעה' }).click();
  await expect(main).toBeFocused();
  chat();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('a dialog left on the hidden previous screen does not hold the keyboard', async ({ browser }) => {
  const page = await join(browser, 'trap');
  await page.addInitScript(() => (Math.random = () => 0));
  await page.reload();
  const chat = await hold(page, 'Chat');
  await likeDemo(page);
  await page.getByRole('dialog').getByRole('button', { name: 'שליחת הודעה' }).click();
  await expect(page.locator('main#main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('main#main')).not.toBeFocused();
  chat();
});
