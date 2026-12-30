import { expect, test, type Browser, type Page } from '@playwright/test';

async function join(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('/');
  await expect(page).toHaveTitle(/ברוכים הבאים/);
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill(name);
  await page.getByLabel('אימייל').fill(`${name}@example.test`);
  await page.getByLabel('סיסמה', { exact: true }).fill('local-e2e-only');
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
    // The app has no manual "new group" form; a group of two is opened through the API here to exercise consent.
    await noa.goto('/#/groups');
    await expect(noa.getByRole('checkbox')).toHaveCount(0);
    const res = await noa.request.post('http://127.0.0.1:3199/token', { data: { id: 'u-noa', email: 'noa@example.test' } });
    const headers = { Authorization: `Bearer ${(await res.json()).token}` };
    const created = await noa.request.post('http://127.0.0.1:3198/api/groups', { headers, data: { memberIds: ['u-dan'] } });
    expect(created.ok()).toBe(true);
    await noa.reload();
    await noa.getByRole('link', { name: /dan/ }).click();
    await expect(noa.getByRole('heading', { level: 1, name: 'dan' })).toBeVisible();
    await expect(noa.getByText('ממתין/ה לאישור')).toBeVisible();
    await expect(noa.getByText('הצ׳אט הקבוצתי ייפתח אחרי שעוד חבר/ה יצטרפו')).toBeVisible();
    await expect(noa.getByLabel('הודעה לקבוצה')).toHaveCount(0);

    await dan.goto('/#/groups');
    await dan.reload();
    await expect(dan.getByRole('link', { name: /צ.אטים/ })).toContainText('1'); // invitations are a badge on Chats
    await expect(dan.getByRole('log')).toHaveCount(0);
  });

  await test.step('accept, see group compatibility, chat both ways', async () => {
    await dan.getByRole('button', { name: 'הצטרפות לקבוצה noa' }).click();
    await dan.getByRole('link', { name: /noa/ }).click();
    await expect(dan.getByText('noa + את/ה: 100%')).toBeVisible(); // identical living habits
    await expect(dan.getByText('פרופיל הבית (ממוצע החברים)')).toBeVisible();
    // A member's name opens that member's profile, and back returns to the group.
    await dan.getByRole('link', { name: 'לפרופיל של noa' }).click();
    await expect(dan.getByRole('heading', { level: 1, name: /noa/ })).toBeVisible();
    await dan.getByRole('button', { name: 'חזרה' }).click();
    await expect(dan.getByRole('heading', { name: 'חברי הקבוצה' })).toBeVisible();
    await noa.getByRole('link', { name: 'לצ׳אט הקבוצתי' }).click();
    await dan.getByRole('link', { name: 'לצ׳אט הקבוצתי' }).click();
    await noa.getByLabel('הודעה לקבוצה').fill('ברוכים הבאים'); // open: two members, mutual match, 100%
    await noa.getByRole('button', { name: 'שליחה' }).click();
    await expect(dan.getByRole('log').getByText('ברוכים הבאים')).toBeVisible();
    await dan.getByLabel('הודעה לקבוצה').fill('תודה!');
    await dan.getByRole('button', { name: 'שליחה' }).click();
    await expect(noa.getByRole('log').getByText('תודה!')).toBeVisible();
  });

  await test.step('the group is listed under the group tab in Chats', async () => {
    await dan.goto('/#/chats');
    await dan.getByRole('button', { name: 'שיחות קבוצתיות' }).click();
    await expect(dan.getByRole('link', { name: /noa/ })).toContainText('תודה!');
    await dan.getByRole('link', { name: /noa/ }).click();
    // Straight into the conversation, and back to the group tab; the group screen is one button away.
    await expect(dan.getByRole('log').getByText('תודה!')).toBeVisible();
    await dan.getByRole('button', { name: 'חזרה' }).click();
    await expect(dan.getByRole('button', { name: 'שיחות קבוצתיות' })).toHaveAttribute('aria-pressed', 'true');
    await dan.getByRole('link', { name: /noa/ }).click();
    await dan.getByRole('link', { name: 'פרטי הקבוצה' }).click();
  });

  await test.step('a third member closes the chat until every pair has a mutual match', async () => {
    const tal = await join(browser, 'tal');
    await like(noa, 'u-tal');
    await like(tal, 'u-noa');
    const groupUrl = dan.url();
    await noa.goto(groupUrl);
    await noa.reload();
    await expect(noa.getByText('tal: ההתאמה הנמוכה ביותר מול חברי הקבוצה היא 100%')).toBeVisible();
    await noa.getByRole('button', { name: 'הזמנת tal' }).click();
    await tal.goto('/#/groups');
    await tal.reload();
    await tal.getByRole('button', { name: /^הצטרפות לקבוצה/ }).click();
    await tal.getByRole('link', { name: /noa/ }).click();
    await expect(tal.getByText('עוד אין מאץ׳ הדדי')).toBeVisible();
    await expect(tal.getByRole('log')).toHaveCount(0);
    await expect(noa.getByRole('log')).toHaveCount(0); // noa polls: the open chat closes for her too

    await like(tal, 'u-dan');
    await like(dan, 'u-tal');
    await tal.goto(groupUrl);
    await tal.reload();
    await tal.getByRole('link', { name: 'לצ׳אט הקבוצתי' }).click();
    await expect(tal.getByRole('log').getByText('תודה!')).toBeVisible();
    await tal.getByRole('link', { name: 'פרטי הקבוצה' }).click();
    await expect(tal.getByText('עוד אין מאץ׳ הדדי')).toHaveCount(0);
    await tal.getByRole('button', { name: 'עזיבת הקבוצה' }).click();
    await tal.getByRole('dialog').getByRole('button', { name: 'כן, לעזוב' }).click();
    await expect(tal).toHaveURL(/groups$/);

    // All three still match each other and no group holds exactly them: a group match, and a way to start its chat.
    await noa.goto('/#/matches');
    await noa.reload();
    await expect(noa.getByRole('heading', { name: 'התאמות קבוצתיות' })).toBeVisible();
    // Nothing about it under Group chats until the group has a message.
    await noa.goto('/#/chats');
    await noa.getByRole('button', { name: 'שיחות קבוצתיות' }).click();
    await expect(noa.getByRole('button', { name: /התחלת שיחה קבוצתית/ })).toHaveCount(0);
    await noa.goto('/#/matches');
    await noa.getByRole('button', { name: 'לקבוצה' }).click();
    await expect(noa.getByRole('heading', { level: 1, name: /dan/ })).toBeVisible();
    await expect(noa.getByText('ממתין/ה לאישור')).toHaveCount(2);
    await noa.getByRole('button', { name: 'עזיבת הקבוצה' }).click();
    await noa.getByRole('dialog').getByRole('button', { name: 'כן, לעזוב' }).click();
    await expect(noa).toHaveURL(/groups$/);
    await noa.goto(groupUrl);
    await dan.goto(groupUrl);
  });

  await test.step('leaving removes access; an empty group disappears', async () => {
    await dan.getByRole('button', { name: 'עזיבת הקבוצה' }).click();
    await dan.getByRole('dialog').getByRole('button', { name: 'כן, לעזוב' }).click();
    await expect(dan).toHaveURL(/groups$/);
    await expect(dan.getByRole('link', { name: /noa/ })).toHaveCount(0);
    await noa.getByRole('button', { name: 'עזיבת הקבוצה' }).click();
    await noa.getByRole('dialog').getByRole('button', { name: 'כן, לעזוב' }).click();
    await expect(noa.getByText('עוד אין קבוצה')).toBeVisible();
  });
});

test('"Get started" opens sign-up, "I already have an account" opens sign-in', async ({ page }) => {
  await page.goto('/#/welcome');
  await page.getByRole('link', { name: 'בואו נתחיל' }).click();
  await expect(page.getByRole('heading', { name: 'יצירת חשבון' })).toBeVisible();
  await page.goto('/#/welcome');
  await page.getByRole('link', { name: 'כבר יש לי משתמש' }).click();
  await expect(page.getByRole('heading', { name: 'התחברות' })).toBeVisible();
});
