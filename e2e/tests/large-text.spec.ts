import { expect, test } from '@playwright/test';

// Text at 200% on a narrow phone (WCAG resize text, and the largest size in the accessibility menu): every sign-up
// step stays within the screen and usable, in both languages.
const WORDS = {
  he: { next: 'המשך', name: 'שם פרטי (חובה)', age: 'גיל (חובה, 18–99)', area: 'חיפוש עיר או שכונה', hasPet: 'יש לי חיית מחמד', yes: 'כן' },
  en: { next: 'Continue', name: 'First name (required)', age: 'Age (required, 18–99)', area: 'Search for a city or neighborhood', hasPet: 'I have a pet', yes: 'Yes' },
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
  await fits();
  await next.click();
  const area = page.getByRole('combobox', { name: words.area });
  await area.fill('תל אביב');
  await area.press('Enter');
  await area.press('Escape');
  await fits();
  await next.click();
  await page.getByRole('radiogroup', { name: words.hasPet }).getByRole('radio', { name: words.yes }).click(); // shows the pet fields
  await fits();
  await next.click();
  await fits();
});
