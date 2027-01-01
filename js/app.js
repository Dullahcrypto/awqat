import { store, setting, setSetting } from './store.js';
import { saveSnap, deleteSnap, useSnap, schedule, effectiveTheme, calc, activeSnap } from './prayer.js';
import { home, liveTick, refreshHome, phase, pick, step, fit } from './home.js';
import { showPhoto, preload } from './photos.js';
import * as P from './pages.js';
import { toast, I, lookSheet } from './ui.js';
import { readOnDevice } from './ocr.js';
import { canSnap, recordSnap, buyLifetime, restore, checkAI, aiOn } from './plan.js';
import { WORKER, shrink, scanBoard, quran, hadith, COLLECTIONS, news, videos } from './net.js';
import { loudTimes, shortcutURL, markLoudSet, markQuietSet, calendarFile, androidAlarmURL, isIOS } from './alerts.js';
import { COUNTRIES, placeLabel } from '../data/places.js';
import { DHIKR } from '../data/content.js';

const $app = document.getElementById('app');
const $nav = document.getElementById('nav');
const cache = { list: null, surah: {}, page: {}, news: undefined, vids: undefined, q: '' };

function applyTheme() {
  const html = document.documentElement, t = effectiveTheme(), sky = phase();
  if (html.dataset.theme !== t) html.dataset.theme = t;
  if (html.dataset.sky !== sky) html.dataset.sky = sky;
  html.dataset.read = setting('reading');
  // On Today the bar above the page takes the color of the photo's sky.
  const css = getComputedStyle(html), top = (location.hash.slice(1) || '/') === '/' ? css.getPropertyValue('--sky').trim() : '';
  const bg = top || css.getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
}

// The bar shows on Today. Every other page has its own back button.
function nav(route) {
  $nav.hidden = route !== '/';
  if (!$nav.innerHTML) $nav.innerHTML = `<a href="#/quran">${I.book(23)}Qur’an</a><a href="#/qibla">${I.compass(23)}Qibla</a><a class="snapbtn" href="#/snap"><i>${I.camera(28)}</i>Snap</a><a href="#/alerts">${I.bell(23)}Alerts</a><a href="#/more">${I.grid(23)}More</a>`;
}

function loadFeeds() {
  if (!cache.newsReq) { cache.newsReq = true; news().then((v) => { cache.news = v; rerenderIf(['/news']); }).catch(() => { cache.news = null; rerenderIf(['/news']); }); }
  if (!cache.vidsReq) { cache.vidsReq = true; videos().then((v) => { cache.vids = v; rerenderIf(['/watch']); }).catch(() => { cache.vids = null; rerenderIf(['/watch']); }); }
}
function rerenderIf(routes) { const r = location.hash.slice(1) || '/'; if (routes.includes(r)) render(true); }

function view(route) {
  let m;
  if (route === '/welcome') return P.welcome();
  if (route === '/') return home();
  if (route === '/snap') return P.snap();
  if (route === '/review') return P.review();
  if (route === '/saved') return P.saved();
  if (route === '/changed') return P.changed();
  if (route === '/times') { P.ps.pending = { times: (activeSnap() || {}).times || {} }; P.ps.shown = null; return P.review(); }
  if (route === '/alerts' || route === '/alarms') return P.alerts();
  if (route === '/setup') return P.setup();
  if (route === '/qibla') return P.qibla();
  if (route === '/quran') {
    if (!cache.list) quran.list().then((l) => { cache.list = l; rerenderIf(['/quran']); }).catch(() => toast('Could not load the surah list. Check your connection.'));
    return P.quranList(cache.list, cache.q);
  }
  if ((m = route.match(/^\/surah\/(\d+)/))) {
    const n = Math.min(114, Math.max(1, +m[1]));
    if (!cache.surah[n]) quran.surah(n).then((d) => { cache.surah[n] = d; rerenderIf([route]); }).catch(() => toast('Could not load this surah.'));
    return P.surah(cache.surah[n], n);
  }
  if ((m = route.match(/^\/mushaf\/(\d+)/))) {
    const p = Math.min(604, Math.max(1, +m[1])); store.set('lastPage', p);
    if (!cache.page[p]) quran.page(p).then((d) => { cache.page[p] = d; rerenderIf([route]); }).catch(() => toast('Could not load this page.'));
    return P.mushaf(cache.page[p], p);
  }
  if (route === '/hadith') { if (!P.hs.data && !P.hs.err) loadHadith(); return P.hadithPage(); }
  if (route === '/sirah') return P.sirah();
  if (route === '/duas') return P.duas();
  if (route === '/names') return P.names();
  if (route === '/tasbih') return P.tasbih();
  if (route === '/calendar') return P.calendar();
  if (route === '/zakat') return P.zakat();
  if (route === '/news') { loadFeeds(); return P.newsPage(cache.news); }
  if (route === '/watch') { loadFeeds(); return P.watchPage(cache.vids); }
  if (route === '/more') return P.more();
  if (route === '/pro') return P.pro();
  if (route === '/settings') return P.settings();
  if (route === '/photos') return P.photos();
  return home();
}

let lastRoute = '';
function render(keepScroll) {
  const route = location.hash.slice(1) || '/';
  applyTheme();
  if (keepScroll && route === '/' && lastRoute === '/' && refreshHome()) return;
  const y = window.scrollY;
  $app.innerHTML = view(route);
  $app.classList.toggle('today', route === '/');
  if (route === '/') { showPhoto(phase()); preload(); }
  nav(route);
  if (route === '/') fit();
  $app.classList.toggle('enter', route !== lastRoute);
  if (keepScroll && route === lastRoute) window.scrollTo(0, y); else if (route !== lastRoute) window.scrollTo(0, 0);
  lastRoute = route;
}

async function loadHadith() {
  const col = COLLECTIONS.find((c) => c[0] === P.hs.col);
  P.hs.data = null; P.hs.err = '';
  try { P.hs.data = await hadith(P.hs.col, P.hs.n); }
  catch { P.hs.err = 'Could not load hadith ' + P.hs.n + ' of ' + col[1] + '. Try another number or check your connection.'; }
  rerenderIf(['/hadith']);
}

// ---------- events ----------
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'INPUT' || el.tagName === 'SELECT') return;
  const a = el.dataset.act, k = el.dataset.k, v = el.dataset.v;
  switch (a) {
    case 'clock': setSetting('clock24', !setting('clock24')); render(true); break;
    case 'mushaf':
      setSetting('mushaf', v);
      if (v === 'maki') toast('Mushaf Maki page layout is coming soon');
      render(true); break;
    case 'reading': {
      // Only what shows changes, so nothing loads again and your place on the page stays.
      const bar = el.closest('.readbar').getBoundingClientRect().bottom;
      const here = [...document.querySelectorAll('.ayah, .list .li')].find((x) => x.getBoundingClientRect().bottom > bar + 8);
      const was = here && here.getBoundingClientRect().top;
      setSetting('reading', v); document.documentElement.dataset.read = v;
      el.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === el));
      if (here && window.scrollY > 0) window.scrollBy(0, here.getBoundingClientRect().top - (was < bar ? bar : was));
      break;
    }
    case 'rotate': P.ps.preview = await rotate(P.ps.preview); P.ps.crop = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 }; render(true); break;
    case 'retake': P.ps.preview = null; P.ps.cropping = false; P.ps.failed = false; render(true); break;
    case 'read': {
      if (!canSnap()) { location.hash = '#/pro'; break; }
      recordSnap();
      try {
        const img = await cropTo(P.ps.preview, P.ps.crop);
        P.ps.cropping = false; P.ps.shown = img; P.ps.error = '';
        const count = (t) => ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].filter((k) => t && t[k] && (t[k].adhan || t[k].iqama)).length;
        // 1) AI reader first: far better on handwriting and messy boards.
        if (WORKER()) {
          P.ps.scanning = true; P.ps.status = 'Reading with AI…'; render(true);
          try {
            const ai = await scanBoard(img);
            if (count(ai.times) >= 3) { P.ps.scanning = false; P.ps.pending = { times: ai.times, confidence: ai.confidence, notes: ai.notes, source: 'ai' }; location.hash = readTo(); break; }
          } catch (e) { P.ps.error = ''; }
        }
        // 2) Backup: read on the phone (works offline).
        P.ps.scanning = true; P.ps.status = 'Reading on your phone…'; render(true);
        const cal = calc(); const prior = {}; Object.keys(cal).forEach((k) => { prior[k] = cal[k].getHours() * 60 + cal[k].getMinutes(); });
        const res = await readOnDevice(img, (msg, f) => { const b = document.querySelector('.badge'); if (b) b.textContent = msg + '… ' + Math.round(f * 100) + '%'; }, prior);
        P.ps.scanning = false;
        if (res.salah >= 2) { P.ps.pending = { times: res.times, low: res.low || [], source: 'phone', found: res.salah }; location.hash = readTo(); }
        else { P.ps.failed = true; P.ps.cropping = true; P.ps.partial = res.times; render(true); }
      } catch (err) { P.ps.scanning = false; P.ps.failed = true; P.ps.cropping = true; P.ps.error = err.message || ''; render(true); }
      break;
    }
    case 'manual': P.ps.pending = { times: P.ps.partial || (activeSnap() || {}).times || {} }; location.hash = '#/review'; break;
    case 'fix': P.ps.pending = { times: P.merged(), source: 'photo' }; location.hash = '#/review'; break;
    case 'update': keep(P.merged(), isIOS && loudTimes().length); break;
    case 'ai': {
      if (!P.ps.preview) break;
      try {
        P.ps.error = ''; P.ps.failed = false; P.ps.scanning = true; P.ps.status = 'Reading with AI…';
        if (location.hash !== '#/snap') location.hash = '#/snap'; else render(true);
        const res = await scanBoard(P.ps.shown || P.ps.preview);
        P.ps.scanning = false; P.ps.pending = { times: res.times || {}, confidence: res.confidence, notes: res.notes, source: 'ai' };
        location.hash = '#/review'; render(true);
      } catch (err) { P.ps.scanning = false; P.ps.failed = true; P.ps.error = err.message; render(true); }
      break;
    }
    case 'savesnap': {
      const times = {};
      new FormData(document.getElementById('rform')).forEach((val, name) => { if (val) times[name] = { adhan: '', iqama: String(val) }; });
      if (!Object.keys(times).length) { toast('Add at least one time first'); break; }
      keep(times, el.dataset.alarm); break;
    }
    case 'ring': {
      setSetting('modes', Object.fromEntries(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((x) => [x, v === 'all' || x === 'fajr' ? 'loud' : 'quiet'])));
      // The page isn't drawn again, so times being typed stay.
      el.parentNode.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === el)); break;
    }
    case 'pick': pick(k); break;
    case 'clockyes': store.set('askClock', false); toast('Good. From now on, saving your times is enough.'); render(true); break;
    case 'clockno': store.set('askClock', false); store.set('shortcutReady', false); store.set('loudSet', null); location.hash = '#/setup'; break;
    case 'getshortcut': {
      if (P.shortcutLink()) { location.href = P.shortcutLink(); break; }
      try { await navigator.clipboard.writeText(P.RECIPE); toast('Copied. Paste it in Shortcuts.'); } catch { toast('Copy the words below, then open Shortcuts'); break; }
      location.href = 'shortcuts://create-shortcut'; break;
    }
    case 'usesnap': useSnap(el.dataset.id || null); toast('Updated'); render(true); break;
    case 'delsnap': if (confirm('Delete these saved times?')) { deleteSnap(el.dataset.id); render(true); } break;
    case 'lead': setSetting('lead', Math.min(60, Math.max(0, setting('lead') + +v))); render(true); break;
    case 'mode': setSetting('modes', { ...setting('modes'), [k]: v }); render(true); break;
    case 'backup': setSetting('backup', !setting('backup')); render(true); break;
    case 'extra': setSetting('extras', { ...setting('extras'), [k]: !setting('extras')[k] }); render(true); break;
    case 'setloud': {
      if (!isIOS) { location.hash = '#/alerts'; toast('Loud alarms work on an iPhone'); break; }
      if (el.dataset.ready) store.set('shortcutReady', true);
      setAlarms();
      break;
    }
    case 'ics': await giveCalendar(); break;
    case 'android': { const p = schedule().find((x) => x.key === k); markLoudSet(); location.href = androidAlarmURL(p); break; }
    case 'compass': startCompass(); break;
    case 'bookmark': store.set('lastRead', { s: +el.dataset.s, a: +el.dataset.a, name: el.dataset.name }); toast('Saved as last read'); break;
    case 'hcol': P.hs.col = v; P.hs.n = 1; P.hs.data = null; render(true); loadHadith(); break;
    case 'hnext': P.hs.n += 1; render(true); loadHadith(); break;
    case 'hprev': P.hs.n = Math.max(1, P.hs.n - 1); render(true); loadHadith(); break;
    case 'hrand': { const c = COLLECTIONS.find((x) => x[0] === P.hs.col); P.hs.n = 1 + Math.floor(Math.random() * c[2]); render(true); loadHadith(); break; }
    case 'dhikr': { const t = store.get('tasbih', { i: 0, n: 0, total: 0 }); t.i = +el.dataset.i; t.n = 0; store.set('tasbih', t); render(true); break; }
    case 'count': {
      const t = store.get('tasbih', { i: 0, n: 0, total: 0, day: '' });
      const today = new Date().toDateString(); if (t.day !== today) { t.total = 0; t.day = today; }
      t.n += 1; t.total += 1;
      const d = DHIKR[t.i % DHIKR.length];
      if (t.n >= d[2]) { t.n = 0; t.i = (t.i + 1) % DHIKR.length; navigator.vibrate && navigator.vibrate([60, 40, 60]); store.set('tasbih', t); render(true); break; }
      navigator.vibrate && navigator.vibrate(12);
      store.set('tasbih', t);
      const n = document.getElementById('tn'); n.textContent = t.n; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop');
      document.getElementById('tt').textContent = t.total; break;
    }
    case 'treset': store.set('tasbih', { i: 0, n: 0, total: 0, day: new Date().toDateString() }); render(true); break;
    case 'cal': P.cs.off += +el.dataset.d; render(true); break;
    case 'theme':
      setSetting('themeAuto', v === 'auto'); if (v !== 'auto') setSetting('theme', v);
      render(true); if (document.querySelector('.sheet')) openSheet(true); break;
    case 'themes': openSheet(); break;
    case 'closesheet': closeSheet(); break;
    case 'buy': {
      const em = (document.getElementById('payemail') || {}).value || '';
      if (!/^\S+@\S+\.\S+$/.test(em)) { toast('Enter a valid email for your receipt'); break; }
      try { await buyLifetime(em.trim()); toast('Lifetime unlocked. Jazakallahu khairan!'); render(true); } catch (err) { toast(err.message); }
      break;
    }
    case 'restore': {
      const ref = (document.getElementById('payref') || {}).value || '';
      if (!ref.trim()) { toast('Paste your Paystack reference'); break; }
      try { await restore(ref); toast('Lifetime restored'); render(true); } catch (err) { toast(err.message); }
      break;
    }
    case 'start': store.set('onboarded', true); location.hash = v ? '#/snap' : '#/'; break;
    case 'gps': getGPS(); break;
    case 'reset': if (confirm('Clear all Awqat data on this phone? Saved times and settings will be removed.')) { Object.keys(localStorage).filter((x) => x.startsWith('awqat:')).forEach((x) => localStorage.removeItem(x)); location.hash = '#/'; location.reload(); } break;
  }
});

document.addEventListener('change', async (e) => {
  const el = e.target, a = el.dataset && el.dataset.act;
  if (!a) return;
  if (a === 'file' && el.files && el.files[0]) {
    if (!canSnap()) { location.hash = '#/pro'; return; }
    P.ps.error = ''; P.ps.failed = false;
    P.ps.preview = await shrink(el.files[0], 2400); P.ps.shown = null; P.ps.partial = null;
    P.ps.crop = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 }; P.ps.cropping = true;
    render(true);
  }
  if (a === 'country') {
    if (el.value === '__gps') return getGPS();
    const [s, lat, lng] = COUNTRIES[el.value][0];
    setSetting('location', { kind: 'state', country: el.value, state: s, label: placeLabel(el.value, s), lat, lng }); afterLocation();
  }
  if (a === 'state') {
    const loc = setting('location'); loc.country = loc.country || 'Nigeria'; const row = COUNTRIES[loc.country].find((x) => x[0] === el.value);
    setSetting('location', { kind: 'state', country: loc.country, state: row[0], label: placeLabel(loc.country, row[0]), lat: row[1], lng: row[2] }); afterLocation();
  }
  if (a === 'method') { setSetting('method', el.value); afterLocation(); }
  if (a === 'madhab') { setSetting('madhab', el.value); afterLocation(); }
  if (a === 'wurl') { store.set('workerUrl', el.value.trim()); cache.news = undefined; cache.vids = undefined; cache.newsReq = false; cache.vidsReq = false; toast(el.value.trim() ? 'Worker link saved' : 'Worker link removed'); render(true); }
  if (a === 'pgo') { const p = Math.min(604, Math.max(1, +el.value || 1)); location.hash = '#/mushaf/' + p; }
  if (a === 'hgo') { const c = COLLECTIONS.find((x) => x[0] === P.hs.col); P.hs.n = Math.min(c[2], Math.max(1, +el.value || 1)); render(true); loadHadith(); }
});

document.addEventListener('input', (e) => {
  const el = e.target, a = el.dataset && el.dataset.act;
  if (a === 'qsearch') {
    cache.q = el.value;
    const list = document.getElementById('slist');
    if (list) list.querySelectorAll('a').forEach((x) => { x.style.display = x.textContent.toLowerCase().includes(cache.q.toLowerCase()) ? '' : 'none'; });
  }
  if (a === 'zak') {
    const z = store.get('zakat', {}); z[el.dataset.k] = el.value; store.set('zakat', z);
    document.getElementById('zres').innerHTML = P.zakatResult(z);
  }
});

/** A new photo is compared with the times in use. The first one gets a full check. */
const readTo = () => (activeSnap() ? '#/changed' : '#/review');
function keep(times, alarm) {
  saveSnap({ id: 's' + Date.now(), label: 'Board, ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), date: Date.now(), times });
  P.ps.pending = null; P.ps.preview = null; P.ps.shown = null; P.ps.partial = null;
  if (alarm) return setAlarms();
  toast('Saved. Awqat now follows these times.');
  location.hash = '#/';
}
/** Hands every loud time to the iPhone's Clock. The first time, the shortcut has to be added. */
function setAlarms() {
  if (!store.get('shortcutReady', false)) { location.hash = '#/setup'; return; }
  if (!store.get('loudSet', null)) store.set('askClock', true);
  markLoudSet();
  location.href = shortcutURL();
  setTimeout(() => { if ((location.hash.slice(1) || '/') === '/') render(true); else location.hash = '#/'; }, 600);
}
document.addEventListener('awqat:pick', () => { if ((location.hash.slice(1) || '/') === '/') { refreshHome(true); applyTheme(); } });
// Swipe the photo to go through the prayers.
let sx = null, sy = 0;
document.addEventListener('touchstart', (e) => { sx = e.target.closest('.hero') ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', (e) => { if (sx == null) return; const t = e.changedTouches[0], dx = t.clientX - sx; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(t.clientY - sy) * 1.5) step(dx < 0 ? 1 : -1); sx = null; }, { passive: true });

async function giveCalendar() {
  const file = new File([calendarFile()], 'awqat-reminders.ics', { type: 'text/calendar' });
  // A Home Screen app on iPhone can't save a download, so it hands the file over instead.
  if (navigator.standalone && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch { return; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Open the file to add the reminders');
  }
  markQuietSet(); render(true);
}

function openSheet(still) {
  closeSheet(true);
  const d = document.createElement('div'); d.id = 'sheetwrap'; if (still) d.className = 'still'; d.innerHTML = lookSheet(setting('themeAuto') ? 'auto' : setting('theme'));
  document.body.appendChild(d);
}
function closeSheet(instant) {
  const w = document.getElementById('sheetwrap'); if (!w) return;
  if (instant) return w.remove();
  w.querySelector('.sheet').style.transition = 'transform .35s'; w.querySelector('.sheet').style.transform = 'translate(-50%,100%)';
  w.querySelector('.sheet-bg').style.opacity = '0'; setTimeout(() => w.remove(), 330);
}
window.addEventListener('hashchange', () => closeSheet(true));

// ---------- crop & rotate ----------
function loadImg(src) { return new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; }); }
async function rotate(src) {
  const i = await loadImg(src), c = document.createElement('canvas');
  c.width = i.height; c.height = i.width;
  const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(i, 0, 0);
  return c.toDataURL('image/jpeg', 0.92);
}
async function cropTo(src, r) {
  const i = await loadImg(src), c = document.createElement('canvas');
  const sx = r.x * i.width, sy = r.y * i.height, sw = r.w * i.width, sh = r.h * i.height;
  c.width = Math.round(sw); c.height = Math.round(sh);
  c.getContext('2d').drawImage(i, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.95);
}
let drag = null;
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-h]'); if (!h) return;
  const box = document.getElementById('cropwrap'); if (!box) return;
  e.preventDefault(); h.setPointerCapture && h.setPointerCapture(e.pointerId);
  drag = { h: h.dataset.h, r: box.getBoundingClientRect(), sx: e.clientX, sy: e.clientY, c: { ...P.ps.crop } };
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = (e.clientX - drag.sx) / drag.r.width, dy = (e.clientY - drag.sy) / drag.r.height, c = { ...drag.c }, min = 0.12;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  if (drag.h === 'move') { c.x = cl(c.x + dx, 0, 1 - c.w); c.y = cl(c.y + dy, 0, 1 - c.h); }
  if (drag.h.includes('l')) { const nx = cl(c.x + dx, 0, c.x + c.w - min); c.w += c.x - nx; c.x = nx; }
  if (drag.h.includes('r')) c.w = cl(c.w + dx, min, 1 - c.x);
  if (drag.h.includes('t')) { const ny = cl(c.y + dy, 0, c.y + c.h - min); c.h += c.y - ny; c.y = ny; }
  if (drag.h.includes('b')) c.h = cl(c.h + dy, min, 1 - c.y);
  P.ps.crop = c;
  const f = document.getElementById('cropframe');
  if (f) Object.assign(f.style, { left: c.x * 100 + '%', top: c.y * 100 + '%', width: c.w * 100 + '%', height: c.h * 100 + '%' });
});
document.addEventListener('pointerup', () => { drag = null; });

function afterLocation() { toast('Prayer times updated for ' + setting('location').label); render(true); }

function getGPS() {
  if (!navigator.geolocation) return toast('Location is not available on this device');
  toast('Finding your location…');
  navigator.geolocation.getCurrentPosition((pos) => {
    const { latitude: lat, longitude: lng } = pos.coords;
    // nearest known state, else "My location"
    let best = null;
    Object.entries(COUNTRIES).forEach(([c, rows]) => rows.forEach(([s, la, ln]) => { const d = (la - lat) ** 2 + (ln - lng) ** 2; if (!best || d < best.d) best = { c, s, d }; }));
    const near = best && best.d < 1.2;
    setSetting('location', { kind: near ? 'state' : 'gps', country: near ? best.c : '', state: near ? best.s : '', label: near ? placeLabel(best.c, best.s) : 'My location', lat, lng });
    afterLocation();
  }, () => toast('Could not get your location. Choose your state instead.'), { enableHighAccuracy: false, timeout: 12000 });
}

// ---------- compass ----------
let compassOn = false;
async function startCompass() {
  const st = document.getElementById('cstatus');
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { st.textContent = 'Compass permission was not given.'; return; }
    }
  } catch { /* ignore */ }
  if (compassOn) return; compassOn = true;
  const handler = (ev) => {
    let hd = ev.webkitCompassHeading;
    if (hd == null && ev.absolute && ev.alpha != null) hd = 360 - ev.alpha;
    if (hd == null) return;
    const dial = document.getElementById('dial'); if (!dial) return;
    dial.style.transform = 'rotate(' + (-hd) + 'deg)';
    const s = document.getElementById('cstatus'); if (s) s.textContent = 'Turn until the arrow points straight up.';
  };
  window.addEventListener('deviceorientationabsolute', handler);
  window.addEventListener('deviceorientation', handler);
  setTimeout(() => { const s = document.getElementById('cstatus'); if (s && s.textContent.startsWith('Lay')) s.textContent = 'No compass found on this device. Use the degrees shown.'; }, 2500);
}

window.addEventListener('resize', fit);
document.fonts.ready.then(fit);

// ---------- boot ----------
window.addEventListener('hashchange', () => render());
let lastMinute = -1;
setInterval(() => {
  const route = location.hash.slice(1) || '/';
  if (route === '/') liveTick();
  const m = new Date().getMinutes();
  if (m !== lastMinute) {
    const themeChanged = document.documentElement.dataset.theme !== effectiveTheme();
    if (lastMinute !== -1 && (route === '/' || themeChanged)) render(true);
    else applyTheme();
    lastMinute = m;
  }
}, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !document.activeElement.matches('input, select')) render(true); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (!store.get('onboarded', false) && !location.hash.slice(1).replace('/', '')) location.hash = '#/welcome';
render();
checkAI().then(() => { const r = location.hash.slice(1); if (r === '/snap' || r === '/review') render(true); });
