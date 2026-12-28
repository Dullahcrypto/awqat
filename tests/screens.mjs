// Opens every page the way an iPhone would, checks the taps, and prints each picture into the log.
import { webkit, devices } from 'playwright';
import assert from 'node:assert/strict';
const base = 'http://localhost:8000/', only = process.env.SIZE || '402x874';
const [width, height] = only.split('x').map(Number);
const T = (iqama) => ({ adhan: '', iqama });
const board = { fajr: T('05:40'), dhuhr: T('13:15'), asr: T('16:00'), maghrib: T('18:30'), isha: T('19:45') };
const saved = { onboarded: true, snaps: [{ id: 'a', label: 'Board, 20 Dec 2026', date: 1797750000000, times: board }], activeSnap: 'a' };
const browser = await webkit.launch();
const bad = [];

async function open(hash, { at = '2026-12-28T12:20:00+01:00', data = saved, name, tall = true, scan } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], viewport: { width, height }, deviceScaleFactor: 2, locale: 'en-US', timezoneId: 'Africa/Lagos', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => bad.push(name + ': ' + e.message));
  await page.clock.setFixedTime(new Date(at));
  await page.addInitScript((d) => { if (!localStorage.length) for (const k in d) localStorage.setItem('awqat:' + k, JSON.stringify(d[k])); }, data);
  await page.route('https://awqat.abdvllhalimii.workers.dev/**', (r) => {
    const u = r.request().url(), json = (b) => r.fulfill({ json: b, headers: { 'Access-Control-Allow-Origin': '*' } });
    if (u.endsWith('/scan')) return scan ? json(scan) : r.fulfill({ status: 500, body: '{}' });
    if (u.endsWith('/news')) return json({ items: [{ title: 'An example headline that runs onto a second line on a phone', link: 'https://example.com', source: 'Example', date: '' }] });
    if (u.endsWith('/videos')) return json({ items: [] });
    return json({ ai: { gemini: true } });
  });
  await page.goto(base + hash);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  if (name) await shot(page, name, tall);
  return page;
}
async function shot(page, name, tall = true) {
  await page.bringToFront();
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 3000))]));
  const seen = await page.evaluate(() => { const s = document.querySelector('.screen'); return s && getComputedStyle(s).opacity + ' ' + s.textContent.trim().length; });
  if (!/^1 \d{2,}/.test(seen || '')) bad.push(name + ' not showing: ' + seen);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) bad.push(`${name}: ${wide}px too wide`);
  const small = await page.evaluate(() => [...document.querySelectorAll('button, a, select, label.btn')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 34 || r.width < 40); }).map((e) => e.textContent.trim().slice(0, 30) || e.getAttribute('aria-label')));
  if (small.length) console.log('SMALL', name, small.join(' | '));
  const cut = await page.evaluate(() => [...document.querySelectorAll('.strip span, .quick a, .nav a, .choice button, .timebox, .next-row, .btn')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim().slice(0, 30)));
  if (cut.length) bad.push(name + ' cut: ' + cut.join(' | '));
  const jpg = await page.screenshot({ type: 'jpeg', quality: 72, fullPage: tall });
  console.log('PHOTO', name, jpg.toString('base64'));
  if (jpg.length < 9000 * width / 402) bad.push(name + ' looks blank: ' + jpg.length);
}

const day = (h) => `2026-12-28T${h}:00+01:00`;
const jobs = [
  () => open('#/', { name: '01-today-dhuhr', tall: false }),
  () => open('#/', { name: '02-today-fajr', at: day('05:35'), tall: false }),
  () => open('#/', { name: '03-today-asr', at: day('15:45'), tall: false }),
  () => open('#/', { name: '04-today-maghrib', at: day('18:25'), tall: false, data: { ...saved, loudSet: ['05:30', '05:35'], shortcutReady: true, quietSet: 'x' } }),
  () => open('#/', { name: '05-today-isha', at: day('21:30'), tall: false, data: { ...saved, loudSet: ['05:30', '05:35'] } }),
  () => open('#/', { name: '06-today-no-board', tall: false, data: { onboarded: true } }),
  () => open('#/', { name: '07-today-clay', tall: false, data: { ...saved, theme: 'clay' } }),
  () => open('#/', { name: '08-today-ink', tall: false, data: { ...saved, theme: 'ink' } }),
  () => open('#/', { name: '09-today-paper', tall: false, data: { ...saved, theme: 'paper' } }),
  () => open('#/alerts', { name: '10-alerts' }),
  () => open('#/setup', { name: '11-setup' }),
  () => open('#/snap', { name: '12-snap' }),
  () => open('#/times', { name: '13-times' }),
  () => open('#/more', { name: '14-more' }),
  () => open('#/settings', { name: '15-settings' }),
  () => open('', { name: '16-welcome', data: {} }),
  () => open('#/saved', { name: '17-saved' }),
  () => open('#/qibla', { name: '18-qibla' }),
  () => open('#/quran', { name: '19-quran', tall: false }),
  () => open('#/hadith', { name: '20-hadith', tall: false }),
  () => open('#/duas', { name: '21-duas', tall: false }),
  () => open('#/tasbih', { name: '22-tasbih' }),
  () => open('#/names', { name: '23-names', tall: false }),
  () => open('#/calendar', { name: '24-calendar' }),
  () => open('#/zakat', { name: '25-zakat' }),
  () => open('#/news', { name: '26-news' }),
  () => open('#/sirah', { name: '27-sirah', tall: false }),
  () => open('#/pro', { name: '28-lifetime' }),
  // Changing alerts
  async () => {
    const p = await open('#/alerts', { data: { ...saved, shortcutReady: true } });
    await p.click('[data-act=lead][data-v="5"]'); assert.match(await p.textContent('.stepper'), /15 minutes/);
    await p.click('[data-act=mode][data-k=isha][data-v=loud]');
    assert.equal(await p.getAttribute('[data-act=mode][data-k=isha][data-v=loud]', 'aria-pressed'), 'true');
    await p.click('[data-act=setloud]'); await p.waitForTimeout(900);
    assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem('awqat:loudSet'))), ['05:25', '05:30', '19:30']);
    await shot(p, '30-alerts-set');
  },
  // The first tap leads to the shortcut's steps
  async () => { const p = await open('#/alerts'); await p.click('[data-act=setloud]'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => location.hash), '#/setup'); },
  // A second photo shows only what moved
  async () => {
    const p = await open('#/snap', { scan: { times: { ...board, fajr: T('05:50'), asr: T('16:15') }, confidence: 'high' } });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await p.setInputFiles('input[type=file] >> nth=1', { name: 'b.png', mimeType: 'image/png', buffer: png });
    await p.click('[data-act=read]'); await p.waitForFunction(() => location.hash === '#/changed');
    await shot(p, '31-changed');
    assert.equal(await p.locator('.diff').count(), 2);
    await p.click('[data-act=update]'); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => location.hash), '#/'); assert.match(await p.textContent('.strip'), /5:50.*1:15.*4:15/s);
  },
  // Typing the times, the first time
  async () => {
    const p = await open('#/snap', { data: { onboarded: true } });
    await p.click('[data-act=manual]'); await p.waitForTimeout(300); await shot(p, '32-type-times');
    await p.fill('input[name=fajr]', '05:45'); await p.click('[data-act=savesnap]'); await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => location.hash), '#/alerts'); assert.match(await p.textContent('.rows'), /Fajr5:35 AM/);
  },
  // Every look can be picked from Today
  async () => {
    const p = await open('#/'); await p.click('[data-act=themes]'); await p.waitForTimeout(500); await shot(p, '33-looks', false);
    for (const k of ['clay', 'ink', 'paper', 'auto', 'sky']) { await p.click(`.sheet [data-v=${k}]`); assert.equal(await p.getAttribute(`.sheet [data-v=${k}]`, 'aria-pressed'), 'true'); }
    await p.click('.sheet .btn'); await p.waitForTimeout(500); assert.equal(await p.locator('.sheet').count(), 0);
  }
];
const results = [];
for (let i = 0; i < jobs.length; i += 4) results.push(...await Promise.allSettled(jobs.slice(i, i + 4).map((j) => j())));
results.forEach((r, i) => { if (r.status === 'rejected') bad.push('job ' + i + ': ' + r.reason.message.slice(0, 400)); });
await browser.close();
console.log(bad.length ? 'PROBLEMS\n' + bad.join('\n') : 'ALL GOOD');
process.exit(bad.length ? 1 : 0);
