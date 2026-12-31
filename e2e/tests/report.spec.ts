import { expect, test, type APIRequestContext } from '@playwright/test';
import pg from '../../backend/node_modules/pg/lib/index.js';
import { REPORT_REASONS } from '../../frontend/src/data/reports';
import { join } from '../join';

const DB = 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e';

async function call(request: APIRequestContext, name: string) {
  const res = await request.post('http://127.0.0.1:3199/token', { data: { id: `u-${name}`, email: `${name}@example.test` } });
  const headers = { Authorization: `Bearer ${(await res.json()).token}` };
  return (data: unknown) => request.post('http://127.0.0.1:3198/api/reports', { headers, data });
}

test('a user can report another profile, once, and nobody can read the report', async ({ browser, request }) => {
  const reported = await join(browser, 'baddie');
  const reporter = await join(browser, 'reporter');
  await join(browser, 'bystander');
  const db = new pg.Client({ connectionString: DB });
  await db.connect();
  const rows = async () => (await db.query("select reporter_id, reported_id, reason, note from reports where reported_id in ('u-baddie', 'd1') order by reported_id desc")).rows;

  const open = async (id: string) => {
    await reporter.goto('/#/matches');
    const social = reporter.waitForResponse((r) => r.url().endsWith('/api/social'));
    await reporter.reload();
    await social;
    await reporter.goto(`/#/profile/${id}`);
    await reporter.getByRole('button', { name: 'דיווח על משתמש/ת' }).click();
  };
  const dialog = reporter.getByRole('dialog');
  const send = async (reason: string, note: string) => {
    await expect(dialog.getByRole('button', { name: 'המשך' })).toBeDisabled();
    await dialog.getByLabel(reason).check();
    await dialog.getByLabel('פרטים נוספים (לא חובה)').fill(note);
    await dialog.getByRole('button', { name: 'המשך' }).click();
    await expect(dialog.getByRole('heading', { name: 'לשלוח את הדיווח?' })).toBeFocused();
    await dialog.getByRole('button', { name: 'שליחת הדיווח' }).click();
    await expect(dialog.getByRole('heading', { name: 'הדיווח נשלח' })).toBeVisible();
    await dialog.getByRole('button', { name: 'סגירה' }).click();
    await expect(dialog).toHaveCount(0);
  };

  try {
    // Nothing is sent before the confirmation.
    await open('u-baddie');
    await dialog.getByLabel('אחר').check();
    await dialog.getByRole('button', { name: 'המשך' }).click();
    await dialog.getByRole('button', { name: 'חזרה' }).click();
    await dialog.getByRole('button', { name: 'ביטול' }).click();
    expect(await rows()).toEqual([]);

    // The backdrop covers the whole screen, and Shift+Tab stays inside: from the step heading and from a chosen radio.
    await open('u-baddie');
    expect((await dialog.boundingBox())!.y).toBe(0);
    const inside = () => reporter.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
    await expect(dialog.getByRole('heading')).toBeFocused();
    await reporter.keyboard.press('Shift+Tab');
    expect(await inside()).toBe(true);
    await dialog.getByLabel('אחר').check();
    await reporter.keyboard.press('Shift+Tab');
    expect(await inside()).toBe(true);
    await reporter.keyboard.press('Escape');

    const first = { reporter_id: 'u-reporter', reported_id: 'u-baddie', reason: 'harassment', note: 'כתב לי דברים פוגעים' };
    await open('u-baddie');
    await send('הטרדה או איום', first.note);
    expect(await rows()).toEqual([first]);

    // A repeat looks the same to the person and changes nothing. A demo profile is reported the same way.
    await open('u-baddie');
    await send('אחר', 'שוב');
    await open('d1');
    await send('פרופיל מזויף או התחזות', '');
    const both = [first, { reporter_id: 'u-reporter', reported_id: 'd1', reason: 'fake', note: null }];
    expect(await rows()).toEqual(both);

    // Server-side validation.
    const post = await call(request, 'reporter');
    expect((await post({ reportedId: 'u-reporter', reason: 'spam' })).status()).toBe(400);
    expect((await post({ reportedId: 'u-bystander', reason: 'nope' })).status()).toBe(400);
    expect((await post({ reportedId: 'u-bystander', reason: 'spam', note: 'a'.repeat(501) })).status()).toBe(400);
    expect((await post({ reportedId: 'u-nobody', reason: 'spam' })).status()).toBe(403);
    expect((await post({ reportedId: 'u-baddie', reason: 'spam' })).status()).toBe(200);
    expect((await request.post('http://127.0.0.1:3198/api/reports', { data: { reportedId: 'u-baddie', reason: 'spam' } })).status()).toBe(401);
    expect(await rows()).toEqual(both);

    // Directly against the database role, as the Data API would: only adding, only as yourself.
    const as = async (sub: string, sql: string) => {
      await db.query('begin');
      try {
        await db.query('set local role authenticated');
        await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub })]);
        await db.query(sql);
        return 'ok';
      } catch (e) {
        return (e as { code?: string }).code;
      } finally {
        await db.query('rollback');
      }
    };
    for (const who of ['u-reporter', 'u-baddie', 'u-bystander']) {
      expect(await as(who, 'select * from reports')).toBe('42501');
      expect(await as(who, 'select count(*) from reports')).toBe('42501');
      expect(await as(who, "update reports set reason = 'other'")).toBe('42501');
      expect(await as(who, 'delete from reports')).toBe('42501');
      expect(await as(who, 'truncate reports')).toBe('42501');
    }
    const insert = (from: string, to: string) => `insert into reports (reporter_id, reported_id, reason) values ('${from}', '${to}', 'spam')`;
    expect(await as('u-bystander', insert('u-bystander', 'u-baddie'))).toBe('ok');
    expect(await as('u-bystander', insert('u-reporter', 'u-bystander'))).toBe('42501');
    expect(await as('u-baddie', insert('u-baddie', 'u-baddie'))).toBe('23514');
    expect(await as('u-bystander', "insert into reports (reporter_id, reported_id, reason, created_at) values ('u-bystander', 'u-baddie', 'spam', now())")).toBe('42501');
    expect(await as('u-bystander', `${insert('u-bystander', 'u-baddie')} returning *`)).toBe('42501');

    // Every reason the app offers is accepted by the database.
    for (const reason of REPORT_REASONS) {
      expect(await as('u-bystander', `insert into reports (reporter_id, reported_id, reason) values ('u-bystander', 'u-baddie', '${reason}')`)).toBe('ok');
    }

    // Deleting the reported profile does not erase the report.
    await db.query("delete from profiles where id = 'u-baddie'");
    expect(await rows()).toEqual(both);
  } finally {
    await db.end();
  }

  // The reported person's own screens carry no trace of it, and their profile has no report button.
  await reported.goto('/#/me/card');
  await expect(reported.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(reported.getByRole('button', { name: 'דיווח על משתמש/ת' })).toHaveCount(0);

  // English, on a narrow phone at 200% text: the dialog fits and scrolls.
  await reporter.setViewportSize({ width: 320, height: 640 });
  await reporter.evaluate(() => localStorage.setItem('shutafit-lang', 'en'));
  await reporter.goto('/#/profile/d2');
  await reporter.reload();
  await reporter.getByRole('button', { name: 'Report user' }).click();
  await reporter.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await dialog.getByLabel('Other').check();
  expect(await dialog.evaluate((el) => [...el.querySelectorAll('*')].every((c) => c.getBoundingClientRect().right <= 321))).toBe(true);
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(dialog.getByRole('heading', { name: 'Report sent' })).toBeVisible();
  await reporter.keyboard.press('Escape');
  await expect(reporter.getByRole('button', { name: 'Report user' })).toBeFocused();
});
