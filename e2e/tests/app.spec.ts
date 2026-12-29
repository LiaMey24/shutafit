import { expect, test, type Browser, type Page } from '@playwright/test';

async function join(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('/');
  await expect(page).toHaveTitle(/ברוכים הבאים/);
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill(name);
  await page.getByLabel('אימייל').fill(`${name}@example.test`);
  await page.getByLabel('סיסמה').fill('local-e2e-only');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();

  await expect(page).toHaveURL(/onboarding/); // a new account goes straight to the questionnaire, not back to the landing page
  await page.getByLabel('שם פרטי (חובה)').fill(name);
  const age = page.getByLabel('גיל (חובה, 18–99)');
  const next = page.getByRole('button', { name: 'המשך' });
  await age.fill('17');
  await expect(next).toBeDisabled();
  await age.fill('18'); // the youngest age the database accepts; the rest of the test needs the profile to be saved
  await expect(next).toBeEnabled();
  await next.click();
  await page.getByRole('combobox', { name: 'חיפוש עיר או שכונה' }).fill('תל אביב');
  await page.keyboard.press('Enter');
  await next.click();
  await next.click(); // step 3: own practices and conditions keep their defaults
  const groups = page.getByRole('radiogroup');
  await expect(groups).toHaveCount(6); // the six living habits
  for (let i = 0; i < 6; i++) await groups.nth(i).getByRole('radio').nth(2).click();
  await page.getByRole('button', { name: /גיימינג/ }).click();
  await page.getByRole('button', { name: 'סיום והתחלת הגילוי' }).click();
  await expect(page).toHaveURL(/discover/);
  return page;
}

async function like(page: Page, otherId: string) {
  // Load the other user from the database first: they may have signed up after this page did.
  await page.goto('/#/matches');
  const social = page.waitForResponse((r) => r.url().endsWith('/api/social'));
  await page.reload();
  await social;
  await page.goto(`/#/profile/${otherId}`);
  await expect(page).toHaveURL(new RegExp(`profile/${otherId}`));
  await page.getByRole('button', { name: 'מתאים לי', exact: true }).click();
}

test('signup, mutual match, chat, and a consent-based group', async ({ browser }) => {
  const noa = await join(browser, 'noa');
  const dan = await join(browser, 'dan');

  await test.step('regression: deck, mutual match and private chat', async () => {
    await like(noa, 'u-dan');
    await expect(noa).toHaveURL(/discover/);
    await like(dan, 'u-noa');
    await expect(dan.getByRole('dialog', { name: /פיט/ })).toBeVisible();
    await dan.getByRole('button', { name: 'שליחת הודעה' }).click();
    await dan.getByLabel('כתבו הודעה...').fill('היי נועה');
    await dan.getByRole('button', { name: 'שליחה' }).click();

    await noa.goto('/#/matches');
    await noa.reload();
    await expect(noa.getByText('היי נועה')).toBeVisible();
  });

  await test.step('invite a match; no access before consent', async () => {
    await noa.goto('/#/groups');
    await noa.getByLabel('שם הקבוצה').fill('הדירה בפלורנטין');
    await noa.getByLabel('dan').check();
    await noa.getByRole('button', { name: 'יצירת קבוצה' }).click();
    await expect(noa.getByRole('heading', { name: 'הדירה בפלורנטין' })).toBeVisible();
    await expect(noa.getByText('ממתין/ה לאישור')).toBeVisible();
    await noa.getByLabel('הודעה לקבוצה').fill('ברוכים הבאים');
    await noa.getByRole('button', { name: 'שליחה' }).click();
    await expect(noa.getByRole('log').getByText('ברוכים הבאים')).toBeVisible();

    await dan.goto('/#/groups');
    await dan.reload();
    await expect(dan.getByRole('link', { name: /צ.אטים/ })).toContainText('1'); // invitations are a badge on Chats
    await expect(dan.getByText('ברוכים הבאים')).toHaveCount(0);
  });

  await test.step('accept, see group compatibility, chat both ways', async () => {
    await dan.getByRole('button', { name: 'הצטרפות לקבוצה הדירה בפלורנטין' }).click();
    await dan.getByRole('link', { name: /הדירה בפלורנטין/ }).click();
    await expect(dan.getByText('noa + את/ה: 100%')).toBeVisible(); // identical living habits
    await expect(dan.getByText('פרופיל הבית (ממוצע החברים)')).toBeVisible();
    await expect(dan.getByRole('log').getByText('ברוכים הבאים')).toBeVisible();
    await dan.getByLabel('הודעה לקבוצה').fill('תודה!');
    await dan.getByRole('button', { name: 'שליחה' }).click();
    await expect(noa.getByRole('log').getByText('תודה!')).toBeVisible();
  });

  await test.step('the group is listed under the group tab in Chats', async () => {
    await dan.goto('/#/chats');
    await dan.getByRole('button', { name: 'שיחות קבוצתיות' }).click();
    await expect(dan.getByRole('link', { name: /הדירה בפלורנטין/ })).toContainText('תודה!');
    await dan.getByRole('link', { name: /הדירה בפלורנטין/ }).click();
  });

  await test.step('leaving removes access; an empty group disappears', async () => {
    await dan.getByRole('button', { name: 'עזיבת הקבוצה' }).click();
    await dan.getByRole('dialog').getByRole('button', { name: 'כן, לעזוב' }).click();
    await expect(dan).toHaveURL(/groups$/);
    await expect(dan.getByRole('link', { name: /הדירה בפלורנטין/ })).toHaveCount(0);
    await noa.getByRole('button', { name: 'עזיבת הקבוצה' }).click();
    await noa.getByRole('dialog').getByRole('button', { name: 'כן, לעזוב' }).click();
    await expect(noa.getByText('עוד אין קבוצה')).toBeVisible();
  });
});

test('unmatching removes the chat on both sides, for good, and both can match again', async ({ browser }) => {
  const [gal, tom] = [await join(browser, 'gal'), await join(browser, 'tom')];
  await like(gal, 'u-tom');
  await expect(gal).toHaveURL(/discover/);
  await like(tom, 'u-gal');
  await tom.getByRole('dialog', { name: /פיט/ }).getByRole('button', { name: 'שליחת הודעה' }).click();
  await tom.getByLabel('כתבו הודעה...').fill('ההודעה הישנה');
  await tom.getByRole('button', { name: 'שליחה' }).click();
  await gal.goto('/#/chats');
  await gal.reload();
  await gal.getByRole('link', { name: 'פתיחת השיחה עם tom' }).click();
  await expect(gal.getByRole('log').getByText('ההודעה הישנה')).toBeVisible();

  await test.step('one side unmatches; the other, with the chat open, loses it', async () => {
    await tom.getByRole('button', { name: 'אפשרויות השיחה' }).click();
    await tom.getByRole('menuitem', { name: 'ביטול התאמה' }).click();
    await tom.getByRole('dialog').getByRole('button', { name: 'ביטול התאמה' }).click();
    await expect(tom).toHaveURL(/matches/);
    await expect(gal).toHaveURL(/chats/); // the next refresh, without a reload
    await expect(gal.getByText('ההודעה הישנה')).toHaveCount(0);
    await gal.goto('/#/matches');
    await expect(gal.getByRole('link', { name: /tom/ })).toHaveCount(0);
  });

  await test.step('still gone after signing out and in again', async () => {
    for (const page of [gal, tom]) {
      await page.goto('/#/me');
      await page.getByRole('button', { name: 'התנתקות' }).click();
      await expect(page).toHaveURL(/welcome/);
      await page.goto('/#/login');
      await page.getByLabel('אימייל').fill(`${page === gal ? 'gal' : 'tom'}@example.test`);
      await page.getByLabel('סיסמה').fill('local-e2e-only');
      await page.getByRole('button', { name: 'כניסה', exact: true }).click();
      await expect(page).toHaveURL(/discover/);
      await page.goto('/#/chats');
      await expect(page.getByText('עוד אין שיחות')).toBeVisible();
    }
  });

  await test.step('both like again: a new match with an empty chat', async () => {
    await like(gal, 'u-tom');
    await expect(gal).toHaveURL(/discover/);
    await expect(gal.getByRole('dialog', { name: /פיט/ })).toHaveCount(0); // one like is not enough
    await like(tom, 'u-gal');
    await tom.getByRole('dialog', { name: /פיט/ }).getByRole('button', { name: 'שליחת הודעה' }).click();
    await expect(tom.getByText('ההודעה הישנה')).toHaveCount(0);
    await tom.getByLabel('כתבו הודעה...').fill('התחלה חדשה');
    await tom.getByRole('button', { name: 'שליחה' }).click();
    await gal.goto('/#/chats');
    await gal.reload();
    await gal.getByRole('link', { name: 'פתיחת השיחה עם tom' }).click();
    await expect(gal.getByRole('log').getByText('התחלה חדשה')).toBeVisible();
    await expect(gal.getByText('ההודעה הישנה')).toHaveCount(0);
  });
});
