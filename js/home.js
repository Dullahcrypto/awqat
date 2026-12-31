// Today: a real sky for the prayer, the day's five times and the way to everything else.
import { schedule, nextPrayer, calc, fmt, left, time, activeSnap } from './prayer.js';
import { store, setting } from './store.js';
import { esc, I, hijri, tileIcon } from './ui.js';
import { img, showPhoto } from './photos.js';
import { mode, alertAt, asDate, loudState, quietState } from './alerts.js';

const MASJID = 'M4 64V21.8L8 6.4 12 21.8V39.7H30V35.8C30 20.5 42 15.4 50 14.1 58 15.4 70 20.5 70 35.8V39.7H88V21.8L92 6.4 96 21.8V64Z';
const MOON = 'M20.4 0C-2.4 3.4-2.4 30.6 20.4 34 7.2 25.5 7.2 8.5 20.4 0Z';

/** The sun's path from sunrise to sunset. After sunset the moon takes it. */
export function sky(now = new Date()) {
  const t = calc(now), rise = t.sunrise, set = t.maghrib, day = 864e5;
  const up = now >= rise && now < set;
  const night = day - (set - rise);
  const part = up ? (now - rise) / (set - rise) : ((now >= set ? now - set : now - set + day) / night);
  const a = Math.PI * (1 - Math.min(1, Math.max(0, part))), x = 176 + 156 * Math.cos(a), y = 180 - 156 * Math.sin(a);
  return `<svg class="sky" viewBox="0 0 352 186" aria-hidden="true">
    <g transform="translate(98 80.2) scale(1.56)"><path d="${MASJID}" fill="var(--masjid)"/></g>
    <path d="M20 180A156 156 0 0 1 332 180" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2 6"/>
    <path d="M0 180H352" stroke="var(--muted)" stroke-opacity=".5"/>
    ${up ? `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle class="halo" r="17" fill="var(--glow)"/><circle r="17" fill="var(--sun)"/></g>`
      : `<path transform="translate(${(x - 12).toFixed(1)} ${(y - 17).toFixed(1)})" d="${MOON}" fill="var(--moon)"/>`}
  </svg>`;
}

const PHASE = { fajr: 'fajr', dhuhr: 'day', asr: 'asr', maghrib: 'maghrib', isha: 'isha' };
let picked = null, back;
const KEYS = Object.keys(PHASE);
const day5 = (now) => schedule(now).filter((p) => p.key !== 'sunrise');
/** The prayer on show: the next one, or the one they tapped. */
function shown(now = new Date()) {
  const nx = nextPrayer(now);
  return !picked || picked === nx.key ? nx : day5(now).find((p) => p.key === picked);
}
export const phase = () => PHASE[shown().key];

const at = (p) => time(asDate(alertAt(p)));
const rings = (p) => (mode(p.key) === 'loud' && loudState() === 'set' ? 'Rings at ' + at(p) : '');
const count = (p, now) => (p.iqama ? 'Iqama ' : 'Adhan ') + (p.main > now ? left(p.main - now) : 'has passed');

function warning() {
  if (store.get('askClock', false)) return `<div class="warn ask"><b>Are the alarms in your Clock?</b><button class="btn sm" data-act="clockyes">Yes</button><button class="btn ghost sm" data-act="clockno">No</button></div>`;
  const w = !activeSnap() ? ['#/snap', 'camera', 'Snap your masjid’s board', 'These times are calculated for ' + setting('location').label + '.']
    : loudState() === 'new' ? ['', 'loud', 'Set my alarms', 'Nothing rings on this phone yet.']
    : loudState() === 'old' ? ['', 'loud', 'Set my alarms again', 'Your times changed since last time.']
    : quietState() === 'old' ? ['#/alerts', 'bell', 'Update your quiet reminders', 'Your times changed since you added them.'] : null;
  if (!w) return '';
  const inside = `<i>${I[w[1]](24)}</i><span><b>${esc(w[2])}</b><small>${esc(w[3])}</small></span>${I.chev(20)}`;
  return w[0] ? `<a class="warn" href="${w[0]}">${inside}</a>` : `<button class="warn" data-act="setloud">${inside}</button>`;
}

const next = (p, now) => `<h1>${esc(p.name)}</h1><p class="big">${fmt(p.main)}</p><p class="till"><b data-live="left">${count(p, now)}</b>${rings(p) ? `<span>${rings(p)}</span>` : ''}</p>`;
const arches = (now) => { const on = shown(now).key, nx = nextPrayer(now).key; return day5(now).map((p, i) => { const m = mode(p.key); return `<button data-act="pick" data-k="${p.key}" aria-pressed="${p.key === on}" class="rise" style="--i:${i}"><i class="arch a-${PHASE[p.key]}">${img(PHASE[p.key], 480)}</i><small>${esc(p.name)}</small><b>${fmt(p.main)}</b>${m === 'loud' ? I.loud(18) : m === 'quiet' ? I.bell(16) : I.off(16)}${p.key === nx ? '<em class="vh">next</em>' : ''}</button>`; }).join(''); };
const LINKS = [['hadith', 'Hadith'], ['sirah', 'Sirah'], ['duas', 'Duas'], ['tasbih', 'Tasbih'], ['names', '99 Names']];

export function home() {
  const now = new Date(), p = shown(now), last = store.get('lastRead', null);
  return `<div class="screen home">
  <section class="hero" aria-label="Prayer time">
    <div class="shots" aria-hidden="true">${sky(now)}</div>
    <header class="home-top"><div><b>${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</b><span>${hijri(now)}, ${esc(setting('location').label.replace(', Nigeria', ''))}</span></div>
      <button class="iconbtn" data-act="themes" aria-label="Change the look">${I.palette(20)}</button></header>
    <div class="next" aria-live="polite">${next(p, now)}</div>
  </section>
  <div class="home-body">
    <div class="strip" role="group" aria-label="Today’s prayers">${arches(now)}</div>
    <div class="note">${warning()}</div>
    <nav class="quick" aria-label="Read and remember">${LINKS.map(([k, n], i) => `<a href="#/${k}" class="rise" style="--i:${i + 3}">${tileIcon(k)}${n}</a>`).join('')}</nav>
    <div class="wides"><a class="wide" href="${last ? '#/surah/' + last.s : '#/quran'}">${img('quran', 800)}<span><b>Qur’an</b><small>${last ? esc(last.name) + ', ayah ' + last.a : 'Open the Mushaf'}</small></span></a>
    <a class="wide" href="#/qibla">${img('kaaba', 800)}<span><b>Qibla</b><small>Find the Kaaba from here</small></span></a></div>
  </div></div>`;
}

/** Sizes the photo so the last thing that fits ends just above the bar. What doesn't fit starts below it, never half hidden. */
export function fit() {
  const home = document.querySelector('.home'), nav = document.querySelector('.nav');
  if (!home || nav.hidden || innerWidth >= 900) return;
  const rect = (e) => e.getBoundingClientRect(), hero = home.querySelector('.hero'), next = home.querySelector('.next');
  const blocks = ['.strip', '.note', '.quick', '.wides'].map((s) => home.querySelector(s));
  blocks.forEach((e) => { e.style.marginTop = ''; });
  const words = next.offsetTop + next.offsetHeight + 16, room = rect(nav.querySelector('.snapbtn i')).top - 10;
  const seen = blocks.filter((e) => e.offsetHeight), under = (e) => rect(e).bottom - rect(hero).bottom;
  const fits = seen.filter((e) => words + under(e) <= room), last = fits[fits.length - 1] || seen[0], rest = seen[seen.indexOf(last) + 1];
  const size = Math.round(Math.min(470, Math.max(words, room - under(last))));
  home.style.setProperty('--hero', size + 'px');
  if (rest) {
    const inner = rest.className === 'note' ? rest.firstElementChild : rest, top = rect(inner).top - rect(home).top;
    const push = rect(nav).top + 2 - top;
    // A big card may peek out. A sliver of one may not.
    if (push > 0 && (rest.className !== 'wides' || push < 48)) rest.style.marginTop = parseFloat(getComputedStyle(inner).marginTop) + push + 'px';
  }
}

/** Changes the words and times in place, so the photo keeps moving. */
export function refreshHome(moved) {
  const n = document.querySelector('.home .next'); if (!n) return false;
  const now = new Date(), p = shown(now), html = next(p, now);
  if (n.innerHTML !== html) { n.innerHTML = html; if (moved) { n.classList.remove('swap'); void n.offsetWidth; n.classList.add('swap'); } }
  if (moved) document.querySelectorAll('.strip button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === p.key));
  else {
    const s = document.querySelector('.strip'), key = arches(now); if (s.dataset.key !== key) { s.innerHTML = key; s.dataset.key = key; }
    document.querySelector('.note').innerHTML = warning();
  }
  showPhoto(phase()); fit();
  return true;
}
export function pick(key) {
  picked = key; clearTimeout(back);
  // It goes back to the next prayer by itself.
  if (key) back = setTimeout(() => { picked = null; document.dispatchEvent(new Event('awqat:pick')); }, 12000);
  document.dispatchEvent(new Event('awqat:pick'));
}
export const step = (d) => pick(KEYS[(KEYS.indexOf(shown().key) + d + 5) % 5]);

export function liveTick() {
  const now = new Date(), t = count(shown(now), now);
  document.querySelectorAll('[data-live="left"]').forEach((e) => { if (e.textContent !== t) e.textContent = t; });
}
