import { expect, test } from '@playwright/test';
import { account, join } from '../join';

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

// The screens with a page title, at the same size, with a match, messages, a group chat and an invitation in them.
for (const lang of ['he', 'en']) test(`screens with a title fit a narrow screen at 200% text (${lang})`, async ({ browser, request }) => {
  const names = [`titles-${lang}`, `titles-${lang}-b`, `titles-${lang}-c`];
  const page = await join(browser, names[0]);
  const [me, b, c] = [await account(request, names[0]), await account(request, names[1]), await account(request, names[2])];
  for (const [x, y, nx, ny] of [[me, b, names[0], names[1]], [me, c, names[0], names[2]], [b, c, names[1], names[2]]] as const) {
    await x.like(ny);
    await y.like(nx);
  }
  expect((await b.send(names[0], 'Supercalifragilisticexpialidocious')).status()).toBe(200);
  const group = (await me.json('POST', '/groups', { memberIds: [`u-${names[1]}`, `u-${names[2]}`] })).id as string;
  for (const who of [b, c]) await who.call('PUT', `/groups/${group}/accept`);
  expect((await me.call('POST', `/groups/${group}/messages`, { id: crypto.randomUUID(), body: 'hi all' })).status()).toBe(200);
  await b.json('POST', '/groups', { memberIds: [`u-${names[0]}`] });
  await page.evaluate((l) => localStorage.setItem('shutafit-lang', l), lang);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['me', 'matches', 'chats', 'groups']) {
    await page.goto(`/#/${path}`);
    await page.reload();
    await expect(page.locator('h1')).toBeVisible();
    // The lists have arrived from the server.
    if (path === 'matches') {
      await expect(page.locator(`a[href$="/chat/u-${names[1]}"]`)).toBeVisible();
      await expect(page.locator(`main a[href$="/groups/${group}"], main a[href$="/groups/${group}/chat"]`).first()).toBeVisible();
    }
    if (path === 'chats') await expect(page.locator(`a[href$="/chat/u-${names[1]}"]`)).toBeVisible();
    if (path === 'groups') await expect(page.getByRole('button', { name: /הצטרפות|Join/ }).first()).toBeVisible();
    // See change-password.spec.ts: the text must have grown before the width is read.
    await page.addStyleTag({ content: '* { transition: none !important }' });
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await expect(page.locator('h1')).toHaveCSS('font-size', '48px'); // the text did grow
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
    // The title's words stay clear of the floating buttons in the top corners.
    const words = await page.locator('h1').evaluate((h) => {
      const range = document.createRange();
      range.selectNodeContents(h);
      return [...range.getClientRects()].map((r) => ({ x: r.x, y: r.y, width: r.width, height: r.height }));
    });
    expect(words.length).toBeGreaterThan(0);
    // The words keep the same margin as the content under them.
    for (const w of words) expect.soft(Math.min(w.x, 320 - w.x - w.width), `${path}: title at the edge`).toBeGreaterThanOrEqual(15);
    const buttons = await page.locator('.fixed button').all();
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    for (const button of buttons) {
      const b = await button.boundingBox();
      if (!b) continue;
      for (const w of words)
        expect.soft(w.x >= b.x + b.width || w.x + w.width <= b.x || w.y >= b.y + b.height || w.y + w.height <= b.y, `${path}: title under a button`).toBe(true);
    }
  }
  // The Group tab of Chats has its own rows.
  await page.goto('/#/chats');
  await page.reload();
  await page.getByRole('button', { name: /שיחות קבוצתיות|Group chats/ }).click();
  await expect(page.locator(`a[href$="/groups/${group}/chat"]`)).toBeVisible();
  await page.addStyleTag({ content: '* { transition: none !important }' });
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await expect(page.locator('h1')).toHaveCSS('font-size', '48px');
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), 'group chats').toBeLessThanOrEqual(320);
  await page.context().close();
});

for (const lang of ['he', 'en']) test(`Discover fits a narrow screen at 200% text (${lang})`, async ({ browser }) => {
  const page = await join(browser, `disc-${lang}`);
  await page.evaluate((l) => localStorage.setItem('shutafit-lang', l), lang);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/#/discover');
  await page.reload();
  const card = page.locator('article');
  await expect(card).toBeVisible();
  await page.addStyleTag({ content: '* { transition: none !important }' });
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await expect(page.locator('h1')).toHaveCSS('font-size', '40px'); // the text did grow
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  // The card is not squeezed, and what is inside it is not cut off.
  expect(await card.evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(700);
  expect(await card.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  expect((await page.getByRole('tabpanel').boundingBox())!.height).toBeGreaterThanOrEqual(100);
  await page.getByRole('tab').last().click();
  await expect(page.getByRole('tab').last()).toHaveAttribute('aria-selected', 'true');
  // The title and the swipe counter stay clear of the floating buttons.
  const boxes = await page.locator('main header').evaluate((h) => [...h.querySelectorAll('h1, h1 + span')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }));
  expect(boxes.length).toBe(2);
  const buttons = await page.locator('.fixed button').all();
  expect(buttons.length).toBeGreaterThanOrEqual(4);
  for (const button of buttons) {
    const b = await button.boundingBox();
    if (!b) continue;
    for (const w of boxes) expect(w.x >= b.x + b.width || w.x + w.width <= b.x || w.y >= b.y + b.height || w.y + w.height <= b.y).toBe(true);
  }
  // My own card as others see it shares the card's upper part.
  await page.goto('/#/me/card');
  await page.reload();
  await expect(card).toBeVisible();
  // At normal text the photo keeps its share of the card.
  const share = await card.evaluate((el) => el.firstElementChild!.getBoundingClientRect().height / el.getBoundingClientRect().height);
  expect(share).toBeLessThan(0.4);
  await page.addStyleTag({ content: '* { transition: none !important }' });
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await card.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  expect((await page.getByRole('tabpanel').boundingBox())!.height).toBeGreaterThanOrEqual(100);

  // The daily-limit card fills its area at normal text, and fits at 200%.
  await page.goto('/#/discover');
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('shutafit-v1')!);
    saved.state.swipeDay = { date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date()), count: 10 };
    localStorage.setItem('shutafit-v1', JSON.stringify(saved));
  });
  await page.reload();
  const ring = page.getByRole('img', { name: /10 \/ 10/ });
  await expect(ring).toBeVisible();
  const fill = await ring.evaluate((el) => el.parentElement!.getBoundingClientRect().height / el.parentElement!.parentElement!.getBoundingClientRect().height);
  expect(fill).toBeGreaterThanOrEqual(0.99);
  await page.addStyleTag({ content: '* { transition: none !important }' });
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const [inner, outer] = await ring.evaluate((el) => [el, el.parentElement!].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
  expect(inner[0]).toBeGreaterThanOrEqual(outer[0]);
  expect(inner[1]).toBeLessThanOrEqual(outer[1]);
  await page.context().close();
});
