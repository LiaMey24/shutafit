import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const OUT = process.argv[2] ?? '.'; // folder with frames/ framesA/ framesB/ (create them first)
const browser = await chromium.launch({ channel: 'chrome' });
async function capture(page, dir, clip, run) {
  const frames = []; const t0 = Date.now(); let n = 0; let on = true;
  const loop = (async () => { while (on) { const t = Date.now() - t0; const buf = await page.screenshot({ type: 'jpeg', quality: 72, ...(clip ? { clip } : {}) }); writeFileSync(`${dir}/f${String(n).padStart(4, '0')}.jpg`, buf); frames.push({ n: n++, t }); } })();
  const marks = await run(() => Date.now() - t0);
  on = false; await loop; return { frames, marks };
}
// A: the real start-up of the app (full 360x640 screen)
const ctxA = await browser.newContext({ viewport: { width: 360, height: 640 }, colorScheme: 'light', reducedMotion: 'no-preference', locale: 'en-US' });
const pageA = await ctxA.newPage();
await pageA.goto('about:blank');
const A = await capture(pageA, `${OUT}/framesA`, null, async (now) => {
  const m = {}; m.nav = now(); pageA.goto('http://localhost:5173/#/discover').catch(() => {}); await pageA.waitForTimeout(6500); m.end = now(); return m;
});
await ctxA.close();
// B: the design preview, stage only: loading loop, ready at an arbitrary moment, fill, house closes, dock on the i, recede
const ctxB = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'no-preference', locale: 'en-US' });
const pageB = await ctxB.newPage();
await pageB.goto('http://localhost:5173/#/dev/brand');
await pageB.waitForTimeout(6000); // the app's own start-up splash is over
const clip = await pageB.evaluate(() => {
  const svgs = [...document.querySelectorAll('main svg, svg')].map((s) => ({ s, r: s.getBoundingClientRect() })).sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height);
  let el = svgs[0].s.parentElement; while (el && parseFloat(getComputedStyle(el).borderTopLeftRadius) < 10) el = el.parentElement;
  const r = (el || svgs[0].s).getBoundingClientRect(); return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: r.width, height: r.height };
});
const B = await capture(pageB, `${OUT}/framesB`, clip, async (now) => {
  const m = { clip };
  await pageB.getByRole('button', { name: 'Start loading' }).click(); m.loadStart = now();
  await pageB.waitForTimeout(3300); m.ready = now();
  await pageB.getByRole('button', { name: 'App is ready: complete' }).click();
  await pageB.waitForTimeout(4000); m.end = now(); return m;
});
await ctxB.close(); await browser.close();
writeFileSync(`${OUT}/frames2.json`, JSON.stringify({ A, B }));
console.log('A frames', A.frames.length, JSON.stringify(A.marks), '| B frames', B.frames.length, JSON.stringify(B.marks));
