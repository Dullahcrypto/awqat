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

async function open(hash, { at = '2026-12-28T12:20:00+01:00', data = saved, name, tall = true, scan, edges } = {}) {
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
  if (edges) await page.addStyleTag({ content: ':root{--safe-t:59px!important;--safe-b:34px!important}' }).then(() => page.evaluate(() => dispatchEvent(new Event('resize'))));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  // Real photos have to arrive, or the page counts as broken.
  const got = await page.waitForFunction(() => [...document.querySelectorAll('.shot, .arch img, .banner img, .wide img, .credits img')].every((i) => i.complete && i.naturalWidth) && (!document.querySelector('.shots') || document.querySelector('.shot.on')), null, { timeout: 15000 }).catch(() => null);
  if (!got) bad.push(name + ': a photo did not load');
  await page.waitForTimeout(950);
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
  // Settle the opening movement, and let the photo arrive.
  await page.evaluate(() => document.getAnimations().forEach((a) => { if (a.effect.getTiming().iterations !== Infinity) a.finish(); }));
  if (!await page.waitForFunction(() => !document.querySelector('.shots:not(.plain)') || document.querySelector('.shot.on'), null, { timeout: 15000 }).catch(() => null)) bad.push(name + ': no photo');
  // At rest, the bar never runs through an icon, a time or the reminder box.
  const half = await page.evaluate(() => { const s = document.querySelector('.nav:not([hidden]) .snapbtn i'); if (!s || scrollY || innerWidth >= 900) return []; const y = s.getBoundingClientRect().top, bar = document.querySelector('.nav').getBoundingClientRect().top; return [...document.querySelectorAll('.quick a, .strip button, .warn')].filter((e) => { const r = e.getBoundingClientRect(); return r.top < bar && r.bottom > y; }).map((e) => e.textContent.trim().slice(0, 24)); });
  if (half.length) bad.push(name + ' behind the bar: ' + half.join(' | '));
  const cut = await page.evaluate(() => [...document.querySelectorAll('.strip button, .quick a, .nav a, .choice button, .timebox, .next, .btn, .warn, .wide')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim().slice(0, 30)));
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
  () => open('#/', { name: '37-today-isha-photo', at: day('19:05'), tall: false, data: { ...saved, modes: { isha: 'loud' }, loudSet: ['19:35'] } }),
  // The same page with an iPhone's top and bottom edges taken off
  () => open('#/', { name: '38-edges', at: day('19:05'), tall: false, data: { ...saved, loudSet: ['05:30', '05:35'] }, edges: true }),
  () => open('#/', { name: '39-edges-tall-box', at: day('18:25'), tall: false, data: { ...saved, loudSet: ['05:30', '05:35'], quietSet: 'x' }, edges: true }),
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
  () => open('#/photos', { name: '29-photos' }),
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
    const p = await open('#/snap', { data: { ...saved, shortcutReady: true, loudSet: ['05:30', '05:35'] }, scan: { times: { ...board, fajr: T('05:50'), asr: T('16:15') }, confidence: 'high' } });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await p.setInputFiles('input[type=file] >> nth=1', { name: 'b.png', mimeType: 'image/png', buffer: png });
    await p.click('[data-act=read]'); await p.waitForFunction(() => location.hash === '#/changed');
    await shot(p, '31-changed');
    assert.equal(await p.locator('.diff').count(), 2);
    await p.click('[data-act=update]'); await p.waitForTimeout(900);
    assert.equal(await p.evaluate(() => location.hash), '#/'); assert.deepEqual(JSON.parse(await p.evaluate(() => localStorage.getItem('awqat:loudSet'))), ['05:40', '05:45']); assert.match(await p.textContent('.strip'), /5:50.*1:15.*4:15/s);
  },
  // Typing the times, the first time
  async () => {
    const p = await open('#/snap', { data: { onboarded: true } });
    await p.click('[data-act=manual]'); await p.waitForTimeout(300); await shot(p, '32-type-times');
    await p.fill('input[name=fajr]', '05:45');
    await p.click('[data-act=ring][data-v=all]'); assert.equal(await p.inputValue('input[name=fajr]'), '05:45', 'choosing what rings keeps the typed time');
    await p.click('[data-alarm]'); await p.waitForTimeout(400);
    // The first time ever, it goes to the one-time setup. From there the alarms go out.
    assert.equal(await p.evaluate(() => location.hash), '#/setup');
    await p.click('[data-act=setloud]'); await p.waitForTimeout(900);
    const set = JSON.parse(await p.evaluate(() => localStorage.getItem('awqat:loudSet')));
    assert.equal(set.length, 6); assert.equal(set[0], '05:35');
    assert.equal(await p.evaluate(() => location.hash), '#/'); assert.match(await p.textContent('.ask'), /in your Clock/); await shot(p, '34-did-it-work', false);
    await p.click('[data-act=clockyes]'); assert.equal(await p.locator('.ask').count(), 0);
    // From now on it is one tap.
    await p.evaluate(() => { location.hash = '#/times'; }); await p.waitForTimeout(300); await p.fill('input[name=fajr]', '05:50'); await p.click('[data-alarm]'); await p.waitForTimeout(900);
    assert.equal(JSON.parse(await p.evaluate(() => localStorage.getItem('awqat:loudSet')))[0], '05:40'); assert.equal(await p.evaluate(() => location.hash), '#/');
  },
  // Tapping an arch, or swiping the photo, moves to that prayer's sky
  async () => {
    const p = await open('#/'); await p.click('[data-k=maghrib]'); await p.waitForTimeout(1500);
    assert.match(await p.textContent('.next'), /Maghrib\s*6:30/); assert.equal(await p.evaluate(() => document.documentElement.dataset.sky), 'maghrib');
    assert.equal(await p.getAttribute('.shot.on', 'data-p'), 'maghrib'); await shot(p, '35-picked-maghrib', false);
    const swipe = (a, b) => p.evaluate(([a, b]) => { const h = document.querySelector('.hero'), t = (x) => ({ clientX: x, clientY: 200 }); const ev = (n, k, x) => { const e = new Event(n, { bubbles: true }); e[k] = [t(x)]; h.dispatchEvent(e); }; ev('touchstart', 'touches', a); ev('touchend', 'changedTouches', b); }, [a, b]);
    await swipe(280, 90); assert.match(await p.textContent('.next'), /Isha/); await swipe(90, 280); assert.match(await p.textContent('.next'), /Maghrib/);
  },
  // With no photos at all, the drawn sky stands in
  async () => {
    const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], viewport: { width, height }, deviceScaleFactor: 2, timezoneId: 'Africa/Lagos', serviceWorkers: 'block' }), p = await ctx.newPage();
    await p.route('https://images.unsplash.com/**', (r) => r.abort()); await p.addInitScript((d) => { for (const k in d) localStorage.setItem('awqat:' + k, JSON.stringify(d[k])); }, saved);
    await p.goto(base + '#/'); await p.waitForSelector('.shots.plain .sky'); await p.waitForTimeout(600); await shot(p, '36-no-photos', false);
  },
  // Arabic, translation or both, in the Qur'an
  async () => {
    const p = await open('#/surah/67'); await p.waitForSelector('.ayah', { timeout: 20000 }); await shot(p, '40-surah-both', false);
    const see = () => p.evaluate(() => ['.ayah .a', '.ayah .e'].map((s) => !!document.querySelector(s).offsetHeight).join());
    assert.equal(await see(), 'true,true');
    const bare = (s) => s.replace(/[^\u0621-\u064A]/g, '');
    assert.ok(!bare(await p.textContent('#a1 .a')).startsWith('بسم'), 'the Bismillah shows once'); assert.ok(bare(await p.textContent('#a1 .a')).startsWith('تبرك'), 'the first ayah is whole');
    // Halfway down, the choice is still on screen, and switching keeps the same ayah in view
    await p.evaluate(() => { const b = document.querySelector('.readbar').offsetHeight; scrollTo(0, document.querySelector('#a12').getBoundingClientRect().top + scrollY - b - 4); }); await p.waitForTimeout(200);
    const top = () => p.evaluate(() => { const b = document.querySelector('.readbar').getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) return 'bar gone'; return [...document.querySelectorAll('.ayah')].find((x) => x.getBoundingClientRect().bottom > b.bottom + 8).id; });
    assert.equal(await top(), 'a12');
    await p.click('[data-act=reading][data-v=ar]'); assert.equal(await see(), 'true,false'); assert.equal(await top(), 'a12'); await shot(p, '41-surah-arabic', false);
    await p.click('[data-act=reading][data-v=en]'); assert.equal(await see(), 'false,true'); assert.equal(await top(), 'a12'); await shot(p, '42-surah-translation', false);
    assert.equal(await p.locator('.ayah .num:visible').count(), 30, 'every ayah keeps its number');
    // Every surah that opens with the Bismillah, and the two that don't
    const firsts = await p.evaluate(async () => { const { afterBismillah } = await import('./js/pages.js'); const j = await (await fetch('https://api.alquran.cloud/v1/quran/quran-uthmani')).json(); return j.data.surahs.map((s) => [s.number, s.ayahs[0].text, afterBismillah(s.ayahs[0].text)]); });
    assert.equal(firsts.length, 114);
    for (const [n, was, now] of firsts) { if (n === 1) continue; assert.ok(now.length && !bare(now).startsWith('بسم'), 'surah ' + n); assert.ok(was.endsWith(now), 'surah ' + n + ' kept whole'); assert.equal(was !== now, n !== 9, 'surah ' + n); }
    console.log('BISMILLAH checked in all 114 surahs');
    // It is remembered, and Duas and Hadith follow it
    await p.evaluate(() => { location.hash = '#/duas'; }); await p.waitForTimeout(400); await p.reload(); await p.waitForSelector('.readbar');
    assert.equal(await p.getAttribute('[data-act=reading][data-v=en]', 'aria-pressed'), 'true');
    assert.equal(await p.locator('.list .t-ar:visible').count(), 0); assert.ok(await p.locator('.list .t-en:visible').count() > 5);
    await p.click('[data-act=reading][data-v=ar]'); assert.equal(await p.locator('.list .t-en:visible').count(), 0); await shot(p, '43-duas-arabic', false); await shot(p, '45-duas-all', true);
    assert.ok(await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').some((f) => /Amiri/.test(f.family)) && getComputedStyle(document.querySelector('.ar')).fontFamily.startsWith('Amiri')), 'Arabic uses the font that comes with the app');
    await p.evaluate(() => { location.hash = '#/hadith'; }); await p.waitForSelector('.card .t-ar', { timeout: 20000 });
    assert.equal(await p.locator('.card .t-en:visible').count(), 0); await shot(p, '44-hadith-arabic', false);
    await p.click('[data-act=reading][data-v=both]'); assert.equal(await p.locator('.card .t-en:visible').count(), 1);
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
