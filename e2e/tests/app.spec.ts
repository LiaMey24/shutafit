import { expect, test, type Browser, type Page } from '@playwright/test';

async function join(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage();
  await page.goto('/#/login');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill(name);
  await page.getByLabel('אימייל').fill(`${name}@example.test`);
  await page.getByLabel('סיסמה').fill('local-e2e-only');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();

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
  const groups = page.getByRole('radiogroup');
  await expect(groups).toHaveCount(5);
  for (let i = 0; i < 5; i++) await groups.nth(i).getByRole('radio').nth(2).click();
  await next.click();
  await groups.first().getByRole('radio').nth(2).click();
  await groups.nth(1).getByRole('radio').first().click();
  await page.getByRole('button', { name: /גיימינג/ }).click();
  await page.getByRole('button', { name: 'בואו נמצא שותפים' }).click();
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
  await page.getByRole('button', { name: '♥ מתאים לי' }).or(page.getByRole('button', { name: 'מתאים לי', exact: true })).click();
}

test('signup, mutual match, chat, and a consent-based group', async ({ browser }) => {
  const noa = await join(browser, 'noa');
  const dan = await join(browser, 'dan');

  await test.step('regression: deck, mutual match and private chat', async () => {
    await like(noa, 'u-dan');
    await expect(noa).toHaveURL(/discover/);
    await like(dan, 'u-noa');
    await expect(dan.getByRole('dialog', { name: /MATCH/ })).toBeVisible();
    await dan.getByRole('button', { name: 'לשלוח הודעה' }).click();
    await dan.getByLabel('כתיבת הודעה').fill('היי נועה');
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
    await expect(dan.getByRole('link', { name: /קבוצות/ })).toContainText('1');
    await expect(dan.getByText('ברוכים הבאים')).toHaveCount(0);
  });

  await test.step('accept, see group compatibility, chat both ways', async () => {
    await dan.getByRole('button', { name: 'הצטרפות לקבוצה הדירה בפלורנטין' }).click();
    await dan.getByRole('link', { name: /הדירה בפלורנטין/ }).click();
    await expect(dan.getByText('noa + את/ה: 94%')).toBeVisible();
    await expect(dan.getByText('פרופיל הבית (ממוצע החברים)')).toBeVisible();
    await expect(dan.getByRole('log').getByText('ברוכים הבאים')).toBeVisible();
    await dan.getByLabel('הודעה לקבוצה').fill('תודה!');
    await dan.getByRole('button', { name: 'שליחה' }).click();
    await expect(noa.getByRole('log').getByText('תודה!')).toBeVisible();
  });

  await test.step('leaving removes access; an empty group disappears', async () => {
    dan.on('dialog', (d) => void d.accept());
    await dan.getByRole('button', { name: 'עזיבת הקבוצה' }).click();
    await expect(dan).toHaveURL(/groups$/);
    await expect(dan.getByRole('link', { name: /הדירה בפלורנטין/ })).toHaveCount(0);
    noa.on('dialog', (d) => void d.accept());
    await noa.getByRole('button', { name: 'עזיבת הקבוצה' }).click();
    await expect(noa.getByText('עוד אין קבוצה')).toBeVisible();
  });
});
