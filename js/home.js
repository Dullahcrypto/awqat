// Today: the sky, the next prayer, the day's times and the way to everything else.
import { schedule, nextPrayer, calc, fmt, left, time, activeSnap } from './prayer.js';
import { setting } from './store.js';
import { esc, I, hijri, FEATURE_ICON } from './ui.js';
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

const at = (p) => time(asDate(alertAt(p)));
function note(p) {
  const kind = p.iqama ? 'Iqama.' : 'Adhan.', m = mode(p.key);
  if (m === 'off') return kind + ' No alert for this one.';
  if (m === 'loud') return kind + (loudState() === 'set' ? ' Loud alarm at ' + at(p) + '.' : ' Loud alarm not set yet.');
  return kind + (quietState() === 'set' ? ' Quiet reminder at ' + at(p) + '.' : ' Quiet reminder not set yet.');
}

function warning() {
  if (!activeSnap()) return ['#/snap', 'Snap your masjid’s board to get its iqama times. These are calculated for ' + setting('location').label + '.'];
  if (loudState() === 'new') return ['#/alerts', 'Your loud alarm isn’t on this phone yet. Tap to set it.'];
  if (loudState() === 'old') return ['#/alerts', 'Your times changed since you set your loud alarm. Tap to set it again.'];
  if (quietState() === 'old') return ['#/alerts', 'Your times changed since you added your quiet reminders. Tap to add them again.'];
  return null;
}

const LINKS = [['hadith', 'Hadith'], ['sirah', 'Sirah'], ['duas', 'Duas'], ['tasbih', 'Tasbih'], ['names', '99 Names']];

export function home() {
  const now = new Date(), sch = schedule(now).filter((p) => p.key !== 'sunrise'), nx = nextPrayer(now), warn = warning();
  return `<div class="screen today">
  <header class="today-top"><div><b>${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</b><span>${hijri(now)}, ${esc(setting('location').label.replace(', Nigeria', ''))}</span></div>
    <button class="iconbtn" data-act="themes" aria-label="Change the look">${I.palette(20)}</button></header>
  ${sky(now)}
  <section class="next" aria-label="Next prayer">
    <div class="next-row"><h1>${esc(nx.name)}</h1><b data-live="left">${left(nx.main - now)}</b></div>
    <p class="big">${fmt(nx.main)}</p>
    <p>${note(nx)}</p>
  </section>
  <a class="strip" href="#/alerts" aria-label="Today’s times. Opens the alerts">
    ${sch.map((p) => { const m = mode(p.key); return `<span class="${p.key === nx.key ? 'on' : ''}"><small>${esc(p.name)}</small><b>${fmt(p.main)}</b>${m === 'loud' ? I.loud(18) : m === 'quiet' ? I.bell(16) : I.off(16)}</span>`; }).join('')}
  </a>
  ${warn ? `<a class="warn" href="${warn[0]}">${esc(warn[1])}</a>` : ''}
  <nav class="quick" aria-label="Read and remember">${LINKS.map(([k, n]) => `<a href="#/${k}"><i>${FEATURE_ICON[k]}</i>${n}</a>`).join('')}</nav>
  </div>`;
}

export function liveTick() {
  const nx = nextPrayer();
  document.querySelectorAll('[data-live="left"]').forEach((e) => { const t = left(nx.ms); if (e.textContent !== t) e.textContent = t; });
}
