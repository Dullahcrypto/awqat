import { schedule, time, calc, snaps, activeSnap, SALAH, qiblaBearing } from './prayer.js';
import { store, setting } from './store.js';
import { esc, I, backbar, hijri, hijriParts, looks, tileIcon } from './ui.js';
import { SIRAH, DUAS, DHIKR, NAMES } from '../data/content.js';
import { COUNTRIES } from '../data/places.js';
import { COLLECTIONS, WORKER } from './net.js';
import { img, PHOTOS, creditURL } from './photos.js';
import { isIOS, isAndroid, mode, alertAt, asDate, backupOn, BACKUP, loudState, quietState, loudTimes } from './alerts.js';
import { aiOn, payOn, isPro, left as snapsLeft, FREE, PRICE, naira, canSnap } from './plan.js';

/** A photo across the top of a page, with the way back on it. */
const banner = (title, photo, href = '#/', sub = '') => `<header class="banner b-${photo}">${img(photo, 1200)}<a class="iconbtn" href="${href}" aria-label="Back">${I.back(20)}</a><div><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;

export const ps = { pending: null, preview: null, scanning: false, error: '' };

// ---------- SNAP ----------
const SAMPLE = `<div class="board" aria-hidden="true"><b>Iqama</b>${[['Fajr', '5:40'], ['Dhuhr', '1:15'], ['Asr', '4:00'], ['Maghrib', '6:30'], ['Isha', '7:45']].map(([n, t], i) => `<span style="--i:${i}">${n}<i>${t}</i></span>`).join('')}<div class="scanline"></div></div>`;
export function snap() {
  if (!canSnap() && !ps.preview) return `<div class="screen">${backbar('Snap the board')}${paywall(true)}</div>`;
  return `<div class="screen">${backbar('Snap the board')}
  ${ps.cropping && ps.preview ? `
  <p class="pad small muted" style="margin:12px 0 0">Drag the corners so the box covers only the prayer times. A tight box reads much better.</p>
  <div class="cropstage"><div class="cropwrap" id="cropwrap"><img src="${ps.preview}" alt="Your photo" draggable="false">
    <div class="cropframe" id="cropframe" data-h="move" style="left:${ps.crop.x * 100}%;top:${ps.crop.y * 100}%;width:${ps.crop.w * 100}%;height:${ps.crop.h * 100}%">
      <i class="hd tl" data-h="tl"></i><i class="hd tr" data-h="tr"></i><i class="hd bl" data-h="bl"></i><i class="hd br" data-h="br"></i>
    </div></div></div>
  <div class="pad" style="display:flex;gap:10px;margin:4px 0 14px"><button class="btn ghost sm" data-act="rotate" style="flex:1">Rotate</button><button class="btn ghost sm" data-act="retake" style="flex:1">Retake</button></div>`
  : `<div class="viewer ${ps.preview ? '' : 'sample'}">
    ${ps.preview ? `<img src="${ps.shown || ps.preview}" alt="Your photo of the prayer timetable">` : SAMPLE}
    <div class="corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    ${ps.scanning ? `<div class="scanline" aria-hidden="true"></div><div class="badge">${esc(ps.status || 'Reading the times…')}</div>` : ''}
  </div>${ps.preview ? '' : '<p class="lead ink" style="margin:0 var(--edge) 18px">Stand straight in front of your masjid’s board and fill the photo with it.</p>'}`}
  ${ps.failed && !ps.scanning ? `<div class="card" style="margin-bottom:14px"><p style="margin:0 0 4px;font-weight:600">Couldn’t read all the times</p><p class="small muted" style="margin:0">${esc(ps.error || 'Awqat found too few times in this photo. Try again closer, straight on, with less glare, or type the times in.')}</p>${aiOn() ? '<button class="btn" data-act="ai" style="margin-top:14px">Read with AI (free)</button>' : ''}</div>` : ''}
  <div class="pad" style="display:flex;flex-direction:column;gap:10px">
    ${ps.cropping && ps.preview ? `<button class="btn" data-act="read">Read these times</button>` : ''}
    <label class="btn ${ps.cropping ? 'ghost' : ''}" style="cursor:pointer">${I.camera(20)}${ps.cropping ? 'Take another photo' : 'Take photo'}<input type="file" accept="image/*" capture="environment" data-act="file" hidden></label>
    <label class="btn ghost" style="cursor:pointer">${I.gallery(20)}Choose from gallery<input type="file" accept="image/*" data-act="file" hidden></label>
    <button class="btn ghost" data-act="manual">Type the times instead</button>
  </div>
  <p class="pad small muted" style="margin-top:16px">${WORKER() ? 'Your photo is sent to Awqat’s AI reader. If that fails, it’s read on your phone.' : 'Photos are read on your phone, so nothing is uploaded.'}${isPro() ? '' : ` <a href="#/pro" style="text-decoration:underline">${snapsLeft()} of ${FREE()} free snaps left today.</a>`}</p>
  </div>`;
}

const NAMES5 = [...SALAH.map((p) => [p.key, p.name]), ['jumuah', 'Jumu’ah']];
const list = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const hm = (t) => { const [h, m] = t.split(':').map(Number); return time(asDate(h * 60 + m)); };

/** The iqama for each prayer. A board with only one time for each prayer means that one. */
export function iqamas(times = {}) {
  const single = !NAMES5.some(([k]) => times[k] && times[k].iqama), out = {};
  NAMES5.forEach(([k]) => { const t = times[k]; const v = t && (t.iqama || (single && t.adhan)); if (v) out[k] = v; });
  return out;
}

export function review() {
  const p = ps.pending || { times: {} }, iq = iqamas(p.times), c = calc();
  const missing = SALAH.filter((x) => !iq[x.key]).map((x) => x.name), low = (p.low || []).filter((k) => iq[k]);
  const intro = missing.length === 5 ? 'Put in the iqama time for each prayer from the board.'
    : missing.length ? `I couldn’t read ${list(missing)}. Add what’s missing, and check the rest.`
    : p.source ? 'These are the iqama times from your photo. Tap one to fix it.' : 'Tap a time to change it.';
  return `<div class="screen">${backbar('Check the times', '#/snap')}
  <p class="lead">${intro}${low.length ? ` ${list(low.map((k) => NAMES5.find((n) => n[0] === k)[1]))} ${low.length === 1 ? 'was' : 'were'} hard to read.` : ''}</p>
  <form class="rows" id="rform">${NAMES5.map(([k, n]) => `<label class="row"><span><b>${n}</b><small>${k === 'jumuah' ? (iq[k] ? 'Fridays only' : 'Fridays use the Dhuhr time') : 'Adhan about ' + time(c[k])}</small></span>
    <span class="timebox ${iq[k] ? '' : 'empty'} ${low.includes(k) ? 'low' : ''}"><input type="time" name="${k}" value="${esc(iq[k] || '')}" aria-label="${n} iqama"><i>Add time</i></span></label>`).join('')}</form>
  ${p.source === 'phone' && aiOn() && ps.preview ? '<div class="pad"><button class="btn ghost" data-act="ai">Not right? Read it with AI</button></div>' : ''}
  ${isIOS ? `<section class="ring"><h2 class="h2">Which ones ring out loud?</h2>
    <div class="seg" role="group" aria-label="Loud alarms">${RING.map(([v, n]) => `<button data-act="ring" data-v="${v}" aria-pressed="${ringing() === v}">${n}</button>`).join('')}</div>
    <p class="muted">${setting('lead') ? setting('lead') + ' minutes before' : 'At'} each iqama, every day, even on silent.${setting('backup') ? ' Fajr rings again 5 minutes later.' : ''}</p></section>
  <div class="foot"><button class="btn" data-act="savesnap" data-alarm="1">${I.loud(20)}Save and set my alarms</button><button class="btn ghost" data-act="savesnap">Save without alarms</button></div>` : '<div class="foot"><button class="btn" data-act="savesnap">Save these times</button></div>'}</div>`;
}
const RING = [['fajr', 'Fajr only'], ['all', 'All five']];
const ringing = () => { const on = SALAH.filter((p) => mode(p.key) === 'loud').map((p) => p.key).join(); return on === 'fajr' ? 'fajr' : on.split(',').length === 5 ? 'all' : ''; };

/** After a second photo: only what is different, with the old time beside the new one. */
export function changed() {
  const was = iqamas((activeSnap() || {}).times), now = iqamas((ps.pending || {}).times);
  const diff = NAMES5.filter(([k]) => now[k] && now[k] !== was[k]), same = SALAH.filter((p) => !diff.some(([k]) => k === p.key)).map((p) => p.name);
  const lead = setting('lead'), n = diff.length;
  return `<div class="screen">${backbar(n ? 'The board changed' : 'Nothing changed', '#/snap')}
  ${ps.shown ? `<img class="boardpic" src="${ps.shown}" alt="Your photo of the board">` : ''}
  <p class="lead ink">${!n ? 'Your new photo has the times you already use.' : n === 1 ? 'One iqama time is different in your new photo.' : n + ' iqama times are different in your new photo.'}</p>
  ${diff.map(([k, name]) => `<div class="diff"><span><b>${name}</b><small>Alert moves to ${time(new Date(asDate(0).getTime() + (+now[k].slice(0, 2) * 60 + +now[k].slice(3) - lead) * 6e4))}</small></span><span>${was[k] ? `<s>${hm(was[k])}</s>` : ''}<b>${hm(now[k])}</b></span></div>`).join('')}
  ${n && same.length ? `<p class="lead">${list(same)} ${same.length === 1 ? 'stays' : 'stay'} the same.</p>` : ''}
  <div class="foot">${n ? `<button class="btn" data-act="update">${isIOS && loudTimes().length ? I.loud(20) + 'Update my times and alarms' : 'Update my times'}</button><div class="two"><button class="btn ghost" data-act="fix">Fix a time</button><a class="btn ghost" href="#/">Keep the old</a></div>` : '<a class="btn" href="#/">Done</a>'}</div></div>`;
}
export const merged = () => {
  const was = iqamas((activeSnap() || {}).times), now = iqamas((ps.pending || {}).times);
  return Object.fromEntries(Object.entries({ ...was, ...now }).map(([k, v]) => [k, { adhan: '', iqama: v }]));
};

export function saved() {
  const all = snaps(); const a = activeSnap();
  return `<div class="screen">${backbar('Saved boards', '#/more')}
  <p class="pad small muted" style="margin:12px 0 0">Every timetable you snap is kept on this phone. Pick which one Awqat follows.</p>
  <div class="list" style="margin-top:12px">
    <div class="li"><span style="display:flex;flex-direction:column;gap:2px"><span style="font-weight:600">Calculated times</span><span class="small muted">${esc(setting('location').label)}, ${esc(setting('method').replace(/([A-Z])/g, ' $1').trim())}</span></span>${a ? '<button class="btn sm ghost" data-act="usesnap" data-id="">Use</button>' : '<span class="small" style="font-weight:600;color:var(--accent)">In use</span>'}</div>
    ${all.map((s) => `<div class="li"><span style="display:flex;flex-direction:column;gap:2px"><span style="font-weight:600">${esc(s.label)}</span><span class="small muted">Snapped ${new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span></span>
      <span style="display:flex;gap:6px">${a && a.id === s.id ? '<span class="small" style="font-weight:600;color:var(--accent);align-self:center">In use</span>' : `<button class="btn sm ghost" data-act="usesnap" data-id="${s.id}">Use</button>`}<button class="iconbtn" aria-label="Delete ${esc(s.label)}" data-act="delsnap" data-id="${s.id}">${I.close(16)}</button></span></div>`).join('')}
  </div>
  ${all.length ? '' : '<div class="empty">No snaps yet. <a href="#/snap" style="text-decoration:underline">Snap a prayer timetable</a> to start.</div>'}
  </div>`;
}

// ---------- ALERTS ----------
const MODES = [['loud', 'Loud'], ['quiet', 'Quiet'], ['off', 'Off']];
const EXTRAS = [['kahf', 'Surah Al-Kahf', 'Fridays at 8:00 AM'], ['fasts', 'Sunnah fasts', '8:30 PM the night before'], ['adhkar', 'Morning adhkar', '20 minutes after Fajr']];
const sw = (on, act, k, label, off = '') => `<button class="sw" role="switch" aria-checked="${on}" aria-label="${label}" data-act="${act}" data-k="${k}" ${off}></button>`;

export function alerts() {
  const lead = setting('lead'), snap = activeSnap(), day = schedule().filter((p) => p.key !== 'sunrise');
  const loud = loudTimes(), ls = loudState(), qs = quietState(), fajr = day[0], x = setting('extras');
  const at = (m) => time(asDate(m));
  return `<div class="screen">${backbar('Choose the alerts')}
  <div class="stepper"><button data-act="lead" data-v="-5" aria-label="Fewer minutes" ${lead ? '' : 'disabled'}>${I.minus(20)}</button><span aria-live="polite"><b>${lead ? lead + ' minutes' : 'On time'}</b><small>${lead ? 'before ' : 'at '}${snap ? 'iqama' : 'adhan'}</small></span><button data-act="lead" data-v="5" aria-label="More minutes" ${lead < 60 ? '' : 'disabled'}>${I.plus(20)}</button></div>
  <div class="rows tight">
    ${day.map((p) => `<div class="row"><span><b>${esc(p.name)}</b><small>${mode(p.key) === 'off' ? 'No alert' : at(alertAt(p))}</small></span><span class="choice" role="group" aria-label="${esc(p.name)} alert">${MODES.map(([m, n]) => `<button data-act="mode" data-k="${p.key}" data-v="${m}" aria-pressed="${mode(p.key) === m}">${n}</button>`).join('')}</span></div>`).join('')}
    <div class="row"><span><b>Second Fajr alarm</b><small>${mode('fajr') !== 'loud' ? 'Only when Fajr is loud' : backupOn() ? 'At ' + at((alertAt(fajr) + BACKUP) % 1440) + ', in case you sleep on' : 'Off'}</small></span>${sw(backupOn(), 'backup', '', 'Second Fajr alarm', mode('fajr') === 'loud' ? '' : 'disabled')}</div>
  </div>

  ${loud.length || ls === 'old' ? `<section class="panel"><h2 class="h2">Loud alarms</h2>
    ${isAndroid ? `<p>Each button opens your Clock with the alarm filled in.</p>${day.filter((p) => mode(p.key) === 'loud').map((p) => `<button class="btn" data-act="android" data-k="${p.key}">${I.loud(20)}Set ${esc(p.name)} for ${at(alertAt(p))}</button>`).join('')}`
    : `<p>${loud.length ? `Awqat puts ${loud.length === 1 ? 'this alarm' : 'these alarms'} in your iPhone’s Clock, where ${loud.length === 1 ? 'it rings' : 'they ring'} every day, even on silent.` : 'No prayer is loud now. Tap to take the old alarms out of your Clock.'}</p>
    ${ls === 'old' && loud.length ? '<p class="flag">Your times changed since the last time you set them.</p>' : ls === 'set' ? `<p class="flag ok">${I.check(18)}Sent to your Clock: ${list(loud.map(hm))}</p>` : ''}
    <button class="btn" data-act="setloud">${I.loud(20)}${!loud.length ? 'Clear my alarms' : ls === 'set' ? 'Set my alarms again' : 'Set my alarms'}</button>
    ${store.get('shortcutReady', false) ? '<a class="textlink" href="#/setup">Alarms not showing up?</a>' : ''}`}</section>` : ''}

  <section class="panel"><h2 class="h2">Quiet reminders</h2>
    <p>These go in your calendar as events that repeat, each with a normal notification.${snap ? '' : ' Your times are calculated, so they drift a little. Snap your board to keep them right.'}</p>
    <div class="rows tight">${EXTRAS.map(([k, n, w]) => `<div class="row"><span><b>${n}</b><small>${w}</small></span>${sw(!!x[k], 'extra', k, n)}</div>`).join('')}</div>
    ${qs === 'old' ? '<p class="flag">Something changed since you last added them. Delete the old Awqat events first, or you’ll get both.</p>' : ''}
    <button class="btn ghost" data-act="ics" ${qs === 'none' ? 'disabled' : ''}>${I.bell(20)}${qs === 'new' || qs === 'none' ? 'Add to my calendar' : 'Add them again'}</button>
  </section></div>`;
}

// What someone pastes into Shortcuts, which builds the shortcut from it (iOS 27 on iPhone 15 Pro and later).
export const RECIPE = 'Name this shortcut Awqat. It gets text as input, with one time on each line, like 05:30. First find all alarms whose label contains Awqat and delete them. Then split the input text by new lines. For each line, add an alarm at that time, with the label Awqat, repeating every day.';
export const shortcutLink = () => (window.AWQAT_CONFIG || {}).SHORTCUT_LINK || '';
const BY_HAND = [
  'In Shortcuts, tap <b>+</b> and name it <b>Awqat</b>.',
  'Add <b>Find Alarms</b> where <b>Label contains Awqat</b>, then <b>Delete Alarms</b>.',
  'Add <b>Split Text</b> with <b>Shortcut Input</b>, by new lines.',
  'Add <b>Repeat with Each</b>, and inside it <b>Add Alarm</b>. Time: <b>Repeat Item</b>. Name: <b>Awqat</b>. Repeat: every day.'
];
export function setup() {
  const link = shortcutLink();
  return `<div class="screen">${backbar(link ? 'Two taps, only once' : 'Set up the alarm once', '#/')}
  <p class="lead">Only your iPhone’s own Clock can ring on silent. This lets Awqat fill it in for you. After today, saving your times is all you do.</p>
  <ol class="cards">
    <li><b>${link ? 'Add the Awqat shortcut' : 'Make the Awqat shortcut'}</b>${link ? '<p>Tap Add Shortcut when it opens.</p>' : '<p>This copies the words below and opens Shortcuts. Paste them in the box that says Describe a Shortcut.</p>'}
      <button class="btn" data-act="getshortcut">${link ? 'Add it' : 'Copy and open Shortcuts'}</button>
      ${link ? '' : `<blockquote>${RECIPE}</blockquote>`}</li>
    <li><b>Put the alarms in your Clock</b><p>Allow what your iPhone asks the first time.</p>
      <button class="btn" data-act="setloud" data-ready="1">${I.loud(20)}Set my alarms</button></li>
  </ol>
  ${link ? '' : `<details class="hand"><summary>No Describe box on your iPhone?</summary><p>It needs iOS 27 on an iPhone 15 Pro or newer. On others, build it by hand once.</p><ol class="steps">${BY_HAND.map((s) => `<li><span>${s}</span></li>`).join('')}</ol></details>`}
  </div>`;
}

export function photos() {
  return `<div class="screen">${backbar('Photos', '#/more')}<p class="lead">Every photo is free to use under the Unsplash License. Thank you to the people who took them.</p>
  <div class="credits">${Object.keys(PHOTOS).map((k) => `<a href="${creditURL(k)}" target="_blank" rel="noopener">${img(k, 480)}<span><b>${esc(PHOTOS[k].by)}</b><small>${esc(PHOTOS[k].what)}</small></span></a>`).join('')}</div></div>`;
}

// ---------- QIBLA ----------
export function qibla() {
  const b = qiblaBearing();
  const loc = setting('location');
  const R = 6371, toR = (d) => d * Math.PI / 180;
  const dLat = toR(21.4225 - loc.lat), dLng = toR(39.8262 - loc.lng);
  const km = Math.round(2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(toR(loc.lat)) * Math.cos(toR(21.4225)) * Math.sin(dLng / 2) ** 2)));
  const dirs = ['north', 'north-northeast', 'northeast', 'east-northeast', 'east', 'east-southeast', 'southeast', 'south-southeast', 'south', 'south-southwest', 'southwest', 'west-southwest', 'west', 'west-northwest', 'northwest', 'north-northwest'];
  return `<div class="screen">${banner('Facing Makkah', 'kaaba', '#/', esc(loc.label) + ', ' + km.toLocaleString() + ' km to the Kaaba')}
  <div class="compass">
    <div class="dial" id="dial">
      <svg viewBox="0 0 300 300" width="300" height="300" aria-hidden="true">
        <circle cx="150" cy="150" r="146" fill="var(--card)" stroke="var(--accent)" stroke-width="1.5"/>
        <circle cx="150" cy="150" r="132" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="10" stroke-dasharray="1.5 5.41"/>
        <text x="150" y="44" text-anchor="middle" fill="currentColor" font-weight="700" font-size="15">N</text>
        <text x="262" y="155" text-anchor="middle" fill="currentColor" opacity=".6" font-size="13">E</text>
        <text x="150" y="268" text-anchor="middle" fill="currentColor" opacity=".6" font-size="13">S</text>
        <text x="38" y="155" text-anchor="middle" fill="currentColor" opacity=".6" font-size="13">W</text>
      </svg>
      <div class="needle" style="transform:rotate(${b}deg)">
        <svg width="40" height="300" viewBox="0 0 40 300" aria-hidden="true"><path d="M20 40 L32 150 L20 160 L8 150 Z" fill="var(--accent)"/><path d="M20 160 L32 150 L20 250 L8 150 Z" fill="currentColor" fill-opacity=".15"/><rect x="11" y="14" width="18" height="18" rx="2" fill="#10261D" stroke="var(--accent)" stroke-width="1.5"/><path d="M11 20 H29" stroke="var(--accent)" stroke-width="1.5"/></svg>
      </div>
    </div>
  </div>
  <div style="text-align:center;margin-top:26px;display:flex;flex-direction:column;gap:4px"><span class="h1" style="font-size:48px;color:var(--accent)">${Math.round(b)}°</span><span class="small muted">${dirs[Math.round(b / 22.5) % 16]} from true north</span><span class="small muted" id="cstatus">Lay your phone flat, then start the compass.</span></div>
  <div class="pad" style="margin-top:18px"><button class="btn" data-act="compass">Start compass</button></div>
  </div>`;
}

// ---------- QUR'AN ----------
/** The source puts the Bismillah inside a surah's first ayah. It's shown above the surah, so it comes off here. */
export function afterBismillah(t) {
  const words = t.replace(/^\uFEFF/, '').trim().split(/\s+/), bare = (w) => (w || '').replace(/[^\u0621-\u064A\u0671]/g, '');
  return bare(words[0]) === 'بسم' && /لرح/.test(bare(words[2])) && words.length > 4 ? words.slice(4).join(' ') : t;
}
const READ = [['ar', 'Arabic'], ['both', 'Both'], ['en', 'Translation']];
/** Arabic, translation or both. One choice for the Qur'an, Hadith and Duas, and it stays on screen while reading. */
const readbar = () => `<div class="readbar"><div class="seg" role="group" aria-label="What to read">${READ.map(([k, n]) => `<button data-act="reading" data-v="${k}" aria-pressed="${setting('reading') === k}">${n}</button>`).join('')}</div></div>`;
const BISMILLAH = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
export function quranList(list, q = '') {
  const m = setting('mushaf');
  const last = store.get('lastRead', null);
  const items = (list || []).filter((s) => !q || (s.englishName + ' ' + s.number + ' ' + s.englishNameTranslation).toLowerCase().includes(q.toLowerCase()));
  return `<div class="screen">${banner('The Qur’an', 'quran')}
  <div class="seg" style="margin:18px 18px 0" role="group" aria-label="Mushaf"><button data-act="mushaf" data-v="madani" aria-pressed="${m === 'madani'}">Mushaf Madani</button><button data-act="mushaf" data-v="maki" aria-pressed="${m === 'maki'}">Mushaf Maki</button></div>
  <div class="pad" style="margin-top:12px;display:flex;gap:10px">
    <a class="btn" href="#/mushaf/${store.get('lastPage', 1)}" style="flex:1">${m === 'madani' ? 'Open the Madani Mushaf' : 'Open the Mushaf'}</a>
  </div>
  ${m === 'maki' ? '<p class="pad small muted" style="margin:10px 0 0">The Makkah print page layout is coming in a later update. Until then the Mushaf opens in the Madani 604-page layout.</p>' : ''}
  ${last ? `<a class="card" href="#/surah/${last.s}" style="display:flex;justify-content:space-between;margin-top:16px"><span>Continue: ${esc(last.name)}, ayah ${last.a}</span>${I.chev()}</a>` : ''}
  <div class="field" style="margin-top:18px"><input class="input" type="search" placeholder="Search surah by name or number" data-act="qsearch" value="${esc(q)}" aria-label="Search surah"></div>
  ${list ? `<div class="list" id="slist">${items.map((s) => `<a class="li" href="#/surah/${s.number}"><span style="display:flex;gap:14px;align-items:center"><span class="num">${s.number}</span><span style="display:flex;flex-direction:column"><span style="font-weight:600">${esc(s.englishName)}</span><span class="small muted">${esc(s.englishNameTranslation)}, ${s.numberOfAyahs} ayahs</span></span></span><span class="ar" style="font-size:20px">${esc(s.name.replace('سُورَةُ ', ''))}</span></a>`).join('')}</div>` : '<div class="spinner"></div>'}
  </div>`;
}

export function surah(data, n) {
  if (!data) return `<div class="screen">${backbar('Surah', '#/quran')}<div class="spinner"></div></div>`;
  const [ar, en] = data;
  return `<div class="screen">${backbar(ar.englishName, '#/quran')}${readbar()}
  <div style="text-align:center;margin:20px 22px 6px;display:flex;flex-direction:column;gap:4px"><span class="ar" style="font-size:34px">${esc(ar.name)}</span><span class="small muted">${esc(ar.englishNameTranslation)}, ${ar.numberOfAyahs} ayahs, ${esc(ar.revelationType)}</span></div>
  ${n !== 1 && n !== 9 ? `<p class="ar t-ar" lang="ar" style="text-align:center;font-size:26px;margin:14px 0 0">${BISMILLAH}</p><p class="only-en pad" style="text-align:center;margin-top:14px">In the name of Allah, the Entirely Merciful, the Especially Merciful.</p>` : ''}
  <div class="list">${ar.ayahs.map((a, i) => {
    let t = a.text; if (n !== 1 && i === 0) t = afterBismillah(t);
    return `<div class="ayah" id="a${a.numberInSurah}"><div class="a t-ar" lang="ar">${esc(t)} <span class="num">${a.numberInSurah}</span></div><div class="e t-en"><span class="num only-en">${a.numberInSurah}</span>${esc(en.ayahs[i].text)}</div>
    <button class="small muted" style="background:none;border:none;padding:8px 0 0;font-weight:600" data-act="bookmark" data-s="${n}" data-a="${a.numberInSurah}" data-name="${esc(ar.englishName)}">Mark as last read</button></div>`; }).join('')}</div>
  <div class="pad" style="display:flex;gap:10px;margin-top:16px">${n > 1 ? `<a class="btn ghost" href="#/surah/${n - 1}">Previous</a>` : ''}${n < 114 ? `<a class="btn" href="#/surah/${n + 1}">Next surah</a>` : ''}</div>
  </div>`;
}

export function mushaf(data, p) {
  const head = data && data.ayahs.length ? data.ayahs[0].surah.englishName + ', Juz ' + data.ayahs[0].juz : '';
  let lastS = null;
  const body = data ? data.ayahs.map((a) => {
    let out = '';
    if (a.surah.number !== lastS && a.numberInSurah === 1) {
      out += `<div style="text-align:center;margin:14px 0 6px;padding:6px;border:1px solid #C9A24A;border-radius:8px;font-size:22px">${esc(a.surah.name)}</div>`;
      if (a.surah.number !== 1 && a.surah.number !== 9) out += '<div style="text-align:center">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>';
    }
    lastS = a.surah.number;
    let t = a.text; if (a.surah.number !== 1 && a.numberInSurah === 1) t = afterBismillah(t);
    return out + esc(t) + ` <span style="color:#9A7B2F">﴿${a.numberInSurah.toLocaleString('ar-EG')}﴾</span> `;
  }).join('') : '';
  return `<div class="screen">${backbar('Mushaf Madani', '#/quran')}
  <p class="pad small muted" style="margin:10px 0 12px">Page ${p} of 604 ${head ? '(' + esc(head) + ')' : ''}</p>
  ${data ? `<div class="mushaf"><div class="pg">${body}</div><div style="text-align:center;margin-top:10px;font-size:14px;color:#7a6a4a">${p}</div></div>` : '<div class="spinner"></div>'}
  <div class="pad" style="display:flex;gap:10px;margin-top:16px">
    <a class="btn ghost" href="#/mushaf/${Math.min(604, p + 1)}" aria-label="Next page">← Next page</a>
    ${p > 1 ? `<a class="btn ghost" href="#/mushaf/${p - 1}" aria-label="Previous page">Previous →</a>` : ''}
  </div>
  <div class="field" style="margin-top:14px"><label for="pgo">Go to page</label><input id="pgo" class="input" type="number" min="1" max="604" value="${p}" data-act="pgo"></div>
  </div>`;
}

// ---------- HADITH ----------
export const hs = { col: 'nawawi', n: 1, data: null, err: '' };
export function hadithPage() {
  const col = COLLECTIONS.find((c) => c[0] === hs.col);
  return `<div class="screen">${backbar('Hadith')}${readbar()}
  <div class="chips" style="margin-top:18px">${COLLECTIONS.map((c) => `<button class="chip" style="flex:0 0 auto;padding:0 14px" data-act="hcol" data-v="${c[0]}" aria-pressed="${c[0] === hs.col}">${esc(c[1].replace('Sahih ', '').replace('Forty Hadith of an-', '40 '))}</button>`).join('')}</div>
  <div class="card" style="margin-top:16px;min-height:220px">
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><span class="k">${esc(col[1])} ${hs.n}</span>${hs.data && hs.data.grade ? `<span class="small muted">${esc(hs.data.grade)}</span>` : ''}</div>
    ${hs.err ? `<p class="muted">${esc(hs.err)}</p>` : hs.data ? `${hs.data.ar ? `<p class="ar t-ar" lang="ar" style="font-size:22px;line-height:1.9;margin:0 0 14px">${esc(hs.data.ar)}</p>` : '<p class="only-ar muted" style="margin:0 0 10px">There’s no Arabic for this one here, so this is the translation.</p>'}<p class="${hs.data.ar ? 't-en' : ''}" style="margin:0;line-height:1.65">${esc(hs.data.en)}</p>${hs.data.section ? `<p class="small muted" style="margin:12px 0 0">${esc(hs.data.section)}</p>` : ''}` : '<div class="spinner"></div>'}
  </div>
  <div class="pad" style="display:flex;gap:10px;margin-top:16px">
    <button class="btn ghost" data-act="hprev" ${hs.n <= 1 ? 'disabled' : ''}>Previous</button>
    <button class="btn" data-act="hnext">Next</button>
  </div>
  <div class="pad" style="display:flex;gap:10px;margin-top:10px">
    <button class="btn ghost" data-act="hrand">${I.shuffle(18)}Random</button>
    <input class="input" type="number" min="1" max="${col[2]}" placeholder="No." aria-label="Hadith number" data-act="hgo" style="width:110px;flex-shrink:0">
  </div>
  <p class="pad small muted" style="margin-top:14px">English and Arabic text from the open hadith-api collection.</p>
  </div>`;
}

// ---------- SIRAH / DUAS / NAMES ----------
export function sirah() {
  return `<div class="screen">${backbar('Sirah')}
  <p class="pad muted" style="margin:12px 0 6px">The life of the Prophet Muhammad ﷺ, in sixteen moments.</p>
  <div class="list">${SIRAH.map(([y, t, d], i) => `<div class="li rise" style="--i:${i};align-items:flex-start;flex-direction:column;gap:4px"><span class="k" style="color:var(--accent)">${y}</span><span class="h2" style="font-size:22px">${esc(t)}</span><span class="muted" style="line-height:1.55">${esc(d)}</span></div>`).join('')}</div></div>`;
}
export function duas() {
  return `<div class="screen">${backbar('Duas & adhkar')}${readbar()}
  <div class="list" style="margin-top:8px">${DUAS.map(([t, a, e, s], i) => `<div class="li rise" style="--i:${i};flex-direction:column;align-items:stretch;gap:8px"><span class="k">${esc(t)}</span><span class="ar t-ar" lang="ar" style="font-size:24px;line-height:1.9;text-align:right">${a}</span><span class="t-en" style="line-height:1.55">${esc(e)}</span><span class="small muted">${esc(s)}</span></div>`).join('')}</div></div>`;
}
export function names() {
  return `<div class="screen">${backbar('The 99 Names')}
  <p class="ar pad" style="text-align:center;font-size:30px;margin:18px 0 4px">أسماء الله الحسنى</p>
  <div class="grid2" style="margin-top:14px">${NAMES.map(([a, t, m], i) => `<div class="tile" style="min-height:120px;justify-content:space-between"><span class="small muted">${i + 1}</span><span class="ar" style="font-size:26px;align-self:flex-end">${a}</span><span style="display:flex;flex-direction:column"><span style="font-weight:600">${esc(t)}</span><span class="small muted">${esc(m)}</span></span></div>`).join('')}</div></div>`;
}

// ---------- TASBIH ----------
export function tasbih() {
  const t = store.get('tasbih', { i: 0, n: 0, total: 0 });
  const d = DHIKR[t.i % DHIKR.length];
  return `<div class="screen">${backbar('Tasbih')}
  <div class="chips" style="margin-top:18px">${DHIKR.map((x, i) => `<button class="chip" style="flex:0 0 auto;padding:0 14px" data-act="dhikr" data-i="${i}" aria-pressed="${i === t.i % DHIKR.length}">${x[1]}</button>`).join('')}</div>
  <button class="bead" data-act="count" aria-label="Count"> <span class="ar" style="font-size:26px;line-height:1.7">${d[0]}</span><span class="n" id="tn">${t.n}</span><span class="small" style="opacity:.8">of ${d[2]}</span></button>
  <p style="text-align:center" class="muted small">Today’s total: <span id="tt">${t.total}</span></p>
  <div class="pad" style="margin-top:10px"><button class="btn ghost" data-act="treset">Reset</button></div></div>`;
}

// ---------- CALENDAR ----------
export const cs = { off: 0 };
export function calendar() {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + cs.off);
  const y = base.getFullYear(), m = base.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const today = new Date();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<div></div>');
  for (let d = 1; d <= days; d++) {
    const dt = new Date(y, m, d), h = hijriParts(dt);
    const fast = dt.getDay() === 1 || dt.getDay() === 4 || (h.day >= 13 && h.day <= 15);
    const isT = dt.toDateString() === today.toDateString();
    cells.push(`<div class="d ${isT ? 'today' : ''} ${fast && !isT ? 'fast' : ''}"><span>${d}</span><small>${h.day}</small></div>`);
  }
  const hmo = (d) => { try { return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'long', year: 'numeric' }).format(d).replace(/ AH$/, ''); } catch { return ''; } };
  return `<div class="screen">${backbar('Hijri calendar', '#/more')}
  <div style="text-align:center;margin:18px 0 4px"><span class="h2">${base.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span><br><span class="small muted">${hmo(new Date(y, m, 1))} to ${hmo(new Date(y, m, days))}</span></div>
  <p style="text-align:center;margin:6px 0 14px" class="small muted">Today: ${hijri()}</p>
  <div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => `<div class="wd">${w}</div>`).join('')}${cells.join('')}</div>
  <p class="pad small muted" style="margin-top:12px">Small numbers are Hijri dates (Umm al-Qura). Outlined days are Sunnah fasts: Mondays, Thursdays and the 13th to 15th of each Hijri month. Your local moon sighting may differ by a day.</p>
  <div class="pad" style="display:flex;gap:10px;margin-top:18px"><button class="btn ghost" data-act="cal" data-d="-1">Previous</button><button class="btn ghost" data-act="cal" data-d="1">Next</button></div></div>`;
}

// ---------- ZAKAT ----------
export function zakat() {
  const z = store.get('zakat', { cash: '', gold: '', silver: '', business: '', owed: '', debts: '', goldPrice: '' });
  const f = (k, l, hint = '') => `<div class="field"><label for="z-${k}">${l}</label><input id="z-${k}" class="input" inputmode="decimal" data-act="zak" data-k="${k}" value="${esc(z[k])}" placeholder="${hint || '₦0'}"></div>`;
  return `<div class="screen">${backbar('Zakat', '#/more')}
  <p class="pad muted" style="margin:12px 0 18px">Add what you have held for a full lunar year. Amounts in naira.</p>
  ${f('goldPrice', 'Gold price today, per gram', '₦ per gram')}
  ${f('cash', 'Cash and bank savings')}${f('gold', 'Value of gold you own')}${f('silver', 'Value of silver you own')}${f('business', 'Business stock for sale')}${f('owed', 'Money owed to you that you expect back')}${f('debts', 'Debts you must pay now')}
  <div class="card" id="zres" style="margin-top:8px">${zakatResult(z)}</div>
  <p class="pad small muted" style="margin-top:12px">Nisab is taken as the value of 85 g of gold. This is a guide; for complex cases, ask a scholar you trust.</p></div>`;
}
export function zakatResult(z) {
  const n = (k) => parseFloat(String(z[k] || '').replace(/[^\d.]/g, '')) || 0;
  const total = n('cash') + n('gold') + n('silver') + n('business') + n('owed') - n('debts');
  const nisab = n('goldPrice') * 85;
  const due = nisab && total >= nisab ? total * 0.025 : 0;
  const ng = (v) => '₦' + Math.round(v).toLocaleString('en-NG');
  return `<div style="display:flex;justify-content:space-between"><span class="muted">Zakatable wealth</span><span>${ng(total)}</span></div>
  <div style="display:flex;justify-content:space-between;margin-top:6px"><span class="muted">Nisab (85 g gold)</span><span>${nisab ? ng(nisab) : 'Add gold price'}</span></div>
  <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><span style="font-weight:600">Zakat due (2.5%)</span><span class="h2">${ng(due)}</span></div>
  ${nisab && total < nisab ? '<p class="small muted" style="margin:8px 0 0">Below nisab, so no zakat is due.</p>' : ''}`;
}

// ---------- NEWS / WATCH / MORE ----------
export function newsPage(items) {
  return `<div class="screen">${backbar('Islamic news', '#/more')}
  ${items === null ? '<div class="empty">News couldn’t load. Check your connection.</div>' : !items ? '<div class="spinner"></div>' : !items.length ? '<div class="empty">No news right now.</div>' : `<div class="list" style="margin-top:8px">${items.map((n) => `<a class="li" href="${esc(n.link)}" target="_blank" rel="noopener" style="flex-direction:column;align-items:flex-start;gap:4px"><span style="font-family:var(--fd);font-size:19px;line-height:1.3">${esc(n.title)}</span><span class="small muted">${esc(n.source)}${n.date ? ', ' + new Date(n.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}</span></a>`).join('')}</div>`}
  </div>`;
}
export function watchPage(v) {
  return `<div class="screen">${backbar('Videos', '#/more')}<div style="margin-top:16px">${v && v.length ? `<div class="list">${v.map((x) => `<a class="li" href="https://www.youtube.com/watch?v=${esc(x.id)}" target="_blank" rel="noopener" style="gap:14px;justify-content:flex-start"><span class="th" style="flex:0 0 120px;height:68px;border-radius:12px;background:var(--card) center/cover url('https://i.ytimg.com/vi/${esc(x.id)}/mqdefault.jpg')"></span><span style="display:flex;flex-direction:column;gap:3px"><span style="font-weight:500;line-height:1.3">${esc(x.title)}</span><span class="small muted">${esc(x.channel)}</span></span></a>`).join('')}</div>` : videoRail(v)}</div></div>`;
}
export function more() {
  const rows = [['news', 'Islamic news'], ['watch', 'Videos'], ['calendar', 'Hijri calendar'], ['zakat', 'Zakat'], ['times', 'Masjid times'], ['saved', 'Saved boards'], ['pro', 'Lifetime'], ['photos', 'Photos'], ['settings', 'Settings']];
  return `<div class="screen">${backbar('More')}
  <div class="menu">${rows.map(([k, n]) => `<a href="#/${k}">${tileIcon(k)}<span>${n}</span>${I.chev(16)}</a>`).join('')}</div></div>`;
}

// ---------- SETTINGS ----------
const METHODS = [['MuslimWorldLeague', 'Muslim World League'], ['Egyptian', 'Egyptian General Authority'], ['UmmAlQura', 'Umm al-Qura, Makkah'], ['Karachi', 'University of Islamic Sciences, Karachi'], ['NorthAmerica', 'ISNA, North America'], ['Dubai', 'Dubai'], ['Qatar', 'Qatar'], ['Kuwait', 'Kuwait']];
export function settings() {
  const loc = setting('location'), th = setting('themeAuto') ? 'auto' : setting('theme');
  return `<div class="screen">${backbar('Settings', '#/more')}
  <a class="card" href="#/pro" style="margin-top:18px;display:flex;justify-content:space-between;align-items:center"><span style="display:flex;flex-direction:column;gap:2px"><span style="font-weight:700">${isPro() ? 'Awqat Lifetime' : 'Free plan'}</span><span class="small muted">${isPro() ? 'Unlimited snaps' : snapsLeft() + ' of ' + FREE() + ' snaps left today. Lifetime is ' + naira(PRICE())}</span></span>${I.chev()}</a>
  <div class="sec-h"><span class="k">Look</span></div>
  <div class="pad">${looks(th)}</div>
  <div class="sec-h"><span class="k">Location</span></div>
  <div class="field"><label for="country">Country</label><select id="country" class="input" data-act="country">${Object.keys(COUNTRIES).map((c) => `<option ${loc.country === c ? 'selected' : ''}>${c}</option>`).join('')}<option value="__gps" ${loc.kind === 'gps' ? 'selected' : ''}>Somewhere else (use my location)</option></select></div>
  ${loc.kind === 'gps' ? '' : `<div class="field"><label for="state">State</label><select id="state" class="input" data-act="state">${(COUNTRIES[loc.country] || []).map(([s]) => `<option value="${s}" ${loc.state === s ? 'selected' : ''}>${s === 'FCT' ? 'Abuja (FCT)' : s}</option>`).join('')}</select></div>`}
  <div class="pad"><button class="btn ghost" data-act="gps">${I.loc(18)}Use my exact location</button></div>
  <div class="sec-h"><span class="k">Calculation</span></div>
  <div class="field"><label for="method">Method (used when you have no snapped times)</label><select id="method" class="input" data-act="method">${METHODS.map(([k, n]) => `<option value="${k}" ${setting('method') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
  <div class="field"><label for="madhab">Asr time</label><select id="madhab" class="input" data-act="madhab"><option value="Shafi" ${setting('madhab') === 'Shafi' ? 'selected' : ''}>Standard (Maliki, Shafi'i, Hanbali)</option><option value="Hanafi" ${setting('madhab') === 'Hanafi' ? 'selected' : ''}>Hanafi</option></select></div>
  <div class="list"><div class="li"><span style="font-weight:500">24-hour clock</span><button class="sw" role="switch" aria-checked="${setting('clock24')}" aria-label="24-hour clock" data-act="clock"></button></div></div>
  <div class="sec-h"><span class="k">AI reader & feeds</span></div>
  <div class="field"><label for="wurl">Awqat worker link</label><input id="wurl" class="input" type="url" placeholder="https://awqat.yourname.workers.dev" value="${esc(store.get('workerUrl', ''))}" data-act="wurl"></div>
  <p class="pad small muted" style="margin-top:-4px">${WORKER() ? 'Connected.' : 'Not connected. Scanning, news and videos need it.'}</p>
  <div class="sec-h"><span class="k">Install on your phone</span></div>
  <div class="card"><p class="small" style="margin:0;line-height:1.6"><b>iPhone:</b> open in Safari, tap Share, then <i>Add to Home Screen</i>.<br><b>Android:</b> open in Chrome, tap ⋮, then <i>Install app</i> or <i>Add to Home screen</i>.</p></div>
  <div class="pad" style="margin-top:18px"><button class="btn ghost" data-act="reset">Clear all data on this phone</button></div>
  </div>`;
}

export function welcome() {
  const loc = setting('location');
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  return `<div class="screen welcome"><header class="banner b-isha tall">${img('isha', 1200)}<div><h1>Awqat</h1><p>Snap your masjid’s board, and never miss a salah.</p></div></header>
  <div class="field"><label for="wstate">Your state</label><select id="wstate" class="input" data-act="state">${(COUNTRIES[loc.country] || COUNTRIES.Nigeria).map(([st]) => `<option value="${st}" ${loc.state === st ? 'selected' : ''}>${st === 'FCT' ? 'Abuja (FCT)' : st}</option>`).join('')}</select></div>
  ${isIOS && !standalone ? '<p class="lead">First tap Share in Safari, then Add to Home Screen, and open Awqat from there. Your times are kept separately in each place.</p>' : ''}
  <div class="foot"><button class="btn" data-act="start" data-v="snap">${I.camera(20)}Snap the board</button><button class="btn ghost" data-act="start">Use calculated times for now</button></div></div>`;
}

// ---------- LIFETIME ----------
export function paywall(limitHit = false) {
  const pro = isPro();
  const perks = [['∞', 'Unlimited snaps', 'Snap every timetable you see, every day'], ['✦', 'First access to new features', 'AI reading and the Mushaf Maki as they arrive'], ['♥', 'Support Awqat', 'Keep it ad-free and growing']];
  return `<div class="pay rise">
    <div class="pay-top">
      <span class="ar" style="font-size:28px;opacity:.9">أوقات</span>
      <span class="pay-t">Awqat Lifetime</span>
      <span class="small" style="opacity:.8">${limitHit ? `You’ve used today’s ${FREE()} free snaps. They reset at midnight.` : 'One payment. Yours forever.'}</span>
      <span class="pay-price">${naira(PRICE())}<small> once</small></span>
    </div>
    <div class="pay-perks">${perks.map(([i, t, d]) => `<div class="perk"><span class="pi">${i}</span><span style="display:flex;flex-direction:column"><span style="font-weight:600">${t}</span><span class="small muted">${d}</span></span></div>`).join('')}</div>
    ${pro ? `<div class="card" style="margin:0 0 4px;text-align:center"><b>Lifetime is active on this phone.</b><br><span class="small muted">Thank you for supporting Awqat.</span></div>` : payOn() ? `
      <div class="field" style="margin:0 0 10px"><label for="payemail">Email for your receipt</label><input id="payemail" class="input" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com"></div>
      <button class="btn" data-act="buy">Unlock lifetime for ${naira(PRICE())}</button>
      <p class="small muted" style="text-align:center;margin:10px 0 0">Secure payment by Paystack: card, bank transfer or USSD.</p>
      <details style="margin-top:14px"><summary class="small" style="font-weight:600;cursor:pointer">Already paid? Restore with your reference</summary>
        <div style="display:flex;gap:8px;margin-top:10px"><input id="payref" class="input" placeholder="Paystack reference"><button class="btn sm" data-act="restore">Restore</button></div></details>`
    : `<button class="btn" disabled style="opacity:.55">Lifetime unlock coming soon</button><p class="small muted" style="text-align:center;margin:10px 0 0">Payments open soon. Until then, you get ${FREE()} free snaps every day.</p>`}
    ${limitHit ? `<button class="btn ghost" data-act="manual" style="margin-top:12px">Type the times instead</button>` : ''}
  </div>`;
}
export function pro() {
  return `<div class="screen">${backbar('Awqat Lifetime')}${paywall(false)}</div>`;
}
