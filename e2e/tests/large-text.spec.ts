import { expect, test } from '@playwright/test';
import { join } from '../join';

// Text at 200% on a narrow phone (WCAG resize text, and the largest size in the accessibility menu): every sign-up
// step stays within the screen and usable, in both languages.
const WORDS = {
  he: { next: 'המשך', name: 'שם פרטי', age: 'גיל (18+)', area: 'חיפוש עיר או שכונה', hasPet: 'יש לי חיית מחמד', yes: 'כן' },
  en: { next: 'Continue', name: 'First name', age: 'Age (18+)', area: 'Search for a city or neighborhood', hasPet: 'I have a pet', yes: 'Yes' },
};

for (const [lang, words] of Object.entries(WORDS)) test(`sign-up fits a narrow screen at 200% text (${lang})`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/#/login');
  await page.evaluate((l) => localStorage.setItem('shutafit-lang', l), lang);
  await page.evaluate((l) => localStorage.setItem('e2e-user', JSON.stringify({ id: `u-large-${l}`, email: `large-${l}@example.test`, name: 'large' })), lang);
  await page.goto('/#/onboarding');
  await page.reload();
  const next = page.getByRole('button', { name: words.next });
  const header = page.locator('main header');
  await expect(header).toHaveCSS('position', 'sticky'); // normal text: the progress stays in view
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));

  const fits = async () => {
    await expect(header).toHaveCSS('position', 'static'); // it would fill the screen if it stayed pinned
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.evaluate(() => window.scrollTo(0, 0));
    const name = (await header.getByText('Shutafit').boundingBox())!;
    for (const button of await page.locator('.fixed button').all()) {
      const b = await button.boundingBox();
      if (b) expect(b.y + b.height <= name.y || b.x + b.width <= name.x || b.x >= name.x + name.width).toBe(true);
    }
  };

  await page.getByLabel(words.name).fill('נועה');
  await page.getByLabel(words.age).fill('25');
  await page.getByRole('radiogroup', { name: words.hasPet }).getByRole('radio', { name: words.yes }).click(); // shows the pet fields
  await fits();
  await next.click();
  const area = page.getByRole('combobox', { name: words.area });
  await area.fill('תל אביב');
  await area.press('Enter');
  await area.press('Escape');
  await fits();
  await next.click();
  await fits();
  await next.click();
  await fits();
});

// The screens with a page title, at the same size.
for (const lang of ['he', 'en']) test(`screens with a title fit a narrow screen at 200% text (${lang})`, async ({ browser }) => {
  const page = await join(browser, `titles-${lang}`);
  await page.evaluate((l) => localStorage.setItem('shutafit-lang', l), lang);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['me', 'matches', 'chats', 'groups']) {
    await page.goto(`/#/${path}`);
    await page.reload();
    await expect(page.locator('h1')).toBeVisible();
    // See change-password.spec.ts: the text must have grown before the width is read.
    await page.addStyleTag({ content: '* { transition: none !important }' });
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
    // The title's words stay clear of the floating buttons in the top corners.
    const words = await page.locator('h1').evaluate((h) => {
      const range = document.createRange();
      range.selectNodeContents(h);
      return [...range.getClientRects()].map((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height }));
    });
    for (const button of await page.locator('.fixed button').all()) {
      const b = await button.boundingBox();
      if (!b) continue;
      for (const w of words)
        expect.soft(w.x >= b.x + b.width || w.x + w.width <= b.x || w.y >= b.y + b.height || w.y + w.height <= b.y, `${path}: title under a button`).toBe(true);
    }
  }
  await page.context().close();
});
