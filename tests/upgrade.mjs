// Opens the old version, publishes the new one over it, and checks what the same phone shows next.
import { webkit, chromium, devices } from 'playwright';
import { symlinkSync, unlinkSync } from 'node:fs';
import assert from 'node:assert/strict';
const point = (to) => { try { unlinkSync('/tmp/site'); } catch {} symlinkSync(to, '/tmp/site'); };
for (const [name, kind] of [['webkit', webkit], ['chromium', chromium]]) {
  point('/tmp/old');
  const browser = await kind.launch(), ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], timezoneId: 'Africa/Lagos' });
  let page = await ctx.newPage();
  await page.goto('http://localhost:8001/');
  await page.evaluate(async () => {
    localStorage.setItem('awqat:onboarded', 'true');
    localStorage.setItem('awqat:snaps', JSON.stringify([{ id: 'a', label: 'Mine', date: 1, times: { fajr: { adhan: '05:20', iqama: '05:41' }, isha: { adhan: '19:30', iqama: '' } } }]));
    localStorage.setItem('awqat:activeSnap', '"a"');
    await navigator.serviceWorker.ready;
  });
  await page.goto('http://localhost:8001/#/'); await page.reload(); await page.waitForTimeout(1500);
  assert.ok(await page.locator('.home .hero').count() && !(await page.evaluate(() => document.documentElement.dataset.read)), name + ': starts on the old version');
  point('/tmp/new');
  await page.reload(); await page.waitForTimeout(5000);
  console.log(name, 'first open after publishing:', await page.evaluate(() => document.documentElement.dataset.read) ? 'new' : 'old');
  await page.close(); page = await ctx.newPage();
  await page.goto('http://localhost:8001/#/'); await page.waitForTimeout(2000);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.read), 'both', name + ': second open is the new version');
  assert.match(await page.textContent('.strip'), /5:41.*7:30/s, name + ': saved times are kept');
  assert.ok(await page.waitForSelector('.shot.on', { timeout: 15000 }), name + ': photos load');
  await page.waitForTimeout(6000);
  const kept = await page.evaluate(() => caches.keys()); assert.ok(kept.includes('awqat-v18') && !kept.includes('awqat-v17'), name + ': ' + kept);
  await ctx.setOffline(true); await page.reload().catch(() => {}); await page.waitForTimeout(1000);
  console.log(name, 'offline:', await page.locator('.home .hero').count() ? 'opens' : 'does not open', 'photos:', await page.locator('.shot.on').count());
  await browser.close();
}
console.log('UPGRADE GOOD');
