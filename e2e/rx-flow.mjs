// usage: BASE=http://127.0.0.1:5188/ node e2e/rx-flow.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { try { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); } catch { console.error('playwright not found: see e2e/README.md'); process.exit(2); } }
const BASE = process.env.BASE || 'http://127.0.0.1:5188/';
const SIZES = [['phone', 390, 844], ['ipad', 820, 1180], ['desktop', 1280, 800]];
const ROUTES = ['', '#/new', '#/patients', '#/bills', '#/masters', '#/appointments', '#/reports', '#/analytics', '#/stock', '#/settings', '#/help', '#/guide'];
let failed = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failed++; };

for (const [tag, w, h] of SIZES) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 900 });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto(BASE); await pg.waitForTimeout(2500);
  // finish setup with a sample doctor so every page is reachable
  await pg.evaluate(async () => {
    const open = indexedDB.open('medscript'); await new Promise((r) => (open.onsuccess = r));
    const db = open.result; const tx = db.transaction('settings', 'readwrite'); const st = tx.objectStore('settings');
    const get = st.get('main'); await new Promise((r) => (get.onsuccess = r));
    const v = get.result?.value || {}; v.setupDone = true; v.specialtyKey = 'ortho'; v.doctor = { ...(v.doctor || {}), fullName: 'Dr. Arjun Mehta', qualifications: 'MS Orthopaedics', regNo: 'RMC 12345', regCouncil: 'RMC' };
    st.put({ key: 'main', value: v }); st.put({ key: 'licgrand', value: true }); await new Promise((r) => (tx.oncomplete = r));
  });
  await pg.reload(); await pg.waitForTimeout(2500);
  for (const r of ROUTES) {
    await pg.goto(BASE + r); await pg.waitForTimeout(700);
    const over = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(over <= 1, `${tag} ${r || '#/'} has no horizontal overflow (${over}px)`);
  }
  await pg.goto(BASE + '#/new'); await pg.waitForTimeout(1200);
  await pg.fill('input[placeholder="Full name"]', 'TEST Patient');
  await pg.locator('input[placeholder="Mobile"]').fill('9876500000');
  const s = pg.locator('input[placeholder^="Search brand"]').first();
  await s.click(); await s.fill('pantocid'); await pg.waitForTimeout(400); await pg.keyboard.press('Enter'); await pg.waitForTimeout(400);
  check(await pg.evaluate(() => document.activeElement?.placeholder?.startsWith('Search brand')), `${tag} focus returns to search after Enter`);
  await pg.keyboard.press('Control+Enter'); await pg.waitForTimeout(900);
  let body = await pg.innerText('body');
  check(/Review & authorise/.test(body), `${tag} Ctrl+Enter opens review`);
  check(/OD\s*·\s*Before food/.test(body), `${tag} PPI defaults to once daily before food`);
  const ack = pg.getByRole('checkbox', { name: /reviewed the alerts/ });
  if (await ack.count()) await ack.check();
  const btn = pg.getByRole('button', { name: /Authorise & generate/ });
  if (await btn.isDisabled()) console.log('blocked:', (await pg.innerText('body')).match(/(missing|required|Add at least)[^\n]*/g));
  if (await btn.count()) { await btn.click(); await pg.waitForTimeout(2500); }
  body = await pg.innerText('body');
  check(/RX-\d{4}-\d+/.test(body), `${tag} prescription authorised with a number`);
  const dl = []; pg.on('download', (d) => dl.push(d.suggestedFilename()));
  await pg.getByRole('button', { name: /Download PDF/ }).click(); await pg.waitForTimeout(2500);
  check(dl.length > 0, `${tag} PDF downloads`);
  check(errs.length === 0, `${tag} no page errors ${errs[0] || ''}`);
  await b.close();
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
