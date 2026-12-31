import { expect, test } from '@playwright/test';
import { join } from '../join';

// The optional housing answers: edited in My Profile, stored, shown to another person, and removable.
test('housing answers are saved, shown to others and can be removed', async ({ browser }) => {
  const owner = await join(browser, 'home'); // skips both questions in sign-up: they are optional
  const viewer = await join(browser, 'visitor');
  const housing = owner.locator('section').filter({ has: owner.getByRole('heading', { name: 'העדפות דיור' }) });
  const save = async () => {
    const done = owner.waitForResponse((r) => r.url().endsWith('/api/profile') && r.request().method() === 'PUT');
    await housing.getByRole('button', { name: 'שמירה' }).click();
    expect((await done).status()).toBe(200);
  };
  const choose = async (count: string, type: string) => {
    await housing.getByRole('button', { name: /עריכ/ }).click();
    await housing.getByLabel('כמה שותפים נוספים? (לא חובה)').selectOption(count);
    await housing.getByLabel('סוג המגורים (לא חובה)').selectOption(type);
    await save();
  };
  const view = async () => {
    await viewer.goto('/#/matches');
    const social = viewer.waitForResponse((r) => r.url().endsWith('/api/social'));
    await viewer.reload();
    await social;
    await viewer.goto('/#/profile/u-home');
    await expect(viewer.getByRole('heading', { name: 'העדפות דיור' })).toBeVisible();
  };

  await owner.goto('/#/me');
  await expect(housing.locator('dl div').filter({ hasText: 'שותפים נוספים' })).toContainText('לא הוגדר');
  await view();
  await expect(viewer.getByText(/שותפים נוספים:/)).toHaveCount(0);
  await expect(viewer.getByText(/סוג מגורים:/)).toHaveCount(0);

  await choose('2', 'sharedStudio');
  await owner.reload();
  await expect(housing.getByText('סטודיו משותף')).toBeVisible();
  await view();
  await expect(viewer.getByText('שותפים נוספים: 2')).toBeVisible();
  await expect(viewer.getByText('סוג מגורים: סטודיו משותף')).toBeVisible();

  await viewer.evaluate(() => localStorage.setItem('shutafit-lang', 'en'));
  await viewer.reload();
  await expect(viewer.getByText('Additional roommates: 2')).toBeVisible();
  await expect(viewer.getByText('Housing type: Shared studio')).toBeVisible();
  await viewer.evaluate(() => localStorage.setItem('shutafit-lang', 'he'));

  await choose('', '');
  await view();
  await expect(viewer.getByText(/שותפים נוספים:/)).toHaveCount(0);
});
