// Works out every alarm and reminder, and hands them to the phone.
// Loud ones go to the iPhone's own Clock through a shortcut named Awqat. Quiet ones go to the calendar.
import { schedule, activeSnap, SALAH } from './prayer.js';
import { store, setting } from './store.js';

export const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = /android/i.test(navigator.userAgent);
export const BACKUP = 5;

const pad = (n) => String(n).padStart(2, '0');
const mins = (d) => d.getHours() * 60 + d.getMinutes();
export const clock = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
export const asDate = (m) => { const d = new Date(); d.setHours(0, m, 0, 0); return d; };
const early = (d) => (mins(d) - setting('lead') + 1440) % 1440;

const dayOf = (friday) => { const d = new Date(); while ((d.getDay() === 5) !== friday) d.setDate(d.getDate() + 1); return d; };
const slot = (key, friday) => schedule(dayOf(friday)).find((p) => p.key === key);

export const mode = (key) => setting('modes')[key] || 'off';
export const backupOn = () => setting('backup') && mode('fajr') === 'loud';
/** When this prayer's alert goes off, as minutes after midnight. */
export const alertAt = (p) => early(p.main);

/** Every time the Clock should ring, as HH:MM. These repeat daily, so Friday's own time isn't in here. */
export function loudTimes() {
  const out = [];
  for (const { key } of SALAH) {
    if (mode(key) !== 'loud') continue;
    const at = alertAt(slot(key, false));
    out.push(clock(at));
    if (key === 'fajr' && backupOn()) out.push(clock((at + BACKUP) % 1440));
  }
  return [...new Set(out)];
}

/** Every quiet reminder: { key, name, at, days } with days as 0 (Sunday) to 6, or null for daily. */
export function quietAlerts() {
  const out = [];
  for (const { key } of SALAH) {
    if (mode(key) !== 'quiet') continue;
    const p = slot(key, false);
    const jumuah = key === 'dhuhr' ? slot(key, true) : null;
    if (jumuah && mins(jumuah.main) !== mins(p.main)) {
      out.push({ key, name: p.name, main: p.main, at: alertAt(p), days: [0, 1, 2, 3, 4, 6] });
      out.push({ key: 'jumuah', name: jumuah.name, main: jumuah.main, at: alertAt(jumuah), days: [5] });
    } else out.push({ key, name: p.name, main: p.main, at: alertAt(p), days: null });
  }
  return out;
}

export const shortcutURL = (times = loudTimes()) => 'shortcuts://run-shortcut?name=Awqat&input=text&text=' + encodeURIComponent(times.join('\n'));

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
/** 'none' when nothing is loud, 'new' before the first time, 'old' when the times moved since, else 'set'. */
export function loudState() {
  const now = loudTimes(), was = store.get('loudSet', null);
  if (!now.length && !(was && was.length)) return 'none';
  if (!was) return 'new';
  // Calculated times move by a minute or so a day. That's only worth a fresh tap after a few days.
  const slack = activeSnap() ? 0 : 5;
  return now.length === was.length && now.every((t, i) => Math.abs(toMin(t) - toMin(was[i])) <= slack) ? 'set' : 'old';
}
export const markLoudSet = () => store.set('loudSet', loudTimes());

const quietKey = () => JSON.stringify([quietAlerts().map((q) => [q.key, q.at]), setting('extras')]);
export function quietState() {
  const any = quietAlerts().length || Object.values(setting('extras')).some(Boolean);
  const was = store.get('quietSet', null);
  return !any ? 'none' : !was ? 'new' : was === quietKey() || !activeSnap() ? 'set' : 'old';
}
export const markQuietSet = () => store.set('quietSet', quietKey());

const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/** One calendar file with a repeating event and an alert for each quiet reminder. */
export function calendarFile(now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Awqat//Prayer Times//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Awqat'];
  const add = (id, title, at, days) => {
    const d = new Date(now); while (days && !days.includes(d.getDay())) d.setDate(d.getDate() + 1);
    lines.push('BEGIN:VEVENT', 'UID:awqat-' + id + '@awqat', 'DTSTAMP:' + stamp,
      'DTSTART:' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + clock(at).replace(':', '') + '00', 'DURATION:PT10M',
      'RRULE:' + (days ? 'FREQ=WEEKLY;BYDAY=' + days.map((x) => BY[x]).join(',') : 'FREQ=DAILY'), 'SUMMARY:' + title, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + title, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  };
  const lead = setting('lead'), x = setting('extras');
  quietAlerts().forEach((q) => add(q.key, q.name + (lead ? ' in ' + lead + ' minutes' : ' now'), q.at, q.days));
  if (x.kahf) add('kahf', 'Read Surah Al-Kahf', 8 * 60, [5]);
  if (x.fasts) add('fasts', 'Sunnah fast tomorrow', 20 * 60 + 30, [0, 3]);
  if (x.adhkar) add('adhkar', 'Morning adhkar', (mins(slot('fajr', false).main) + 20) % 1440, null);
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/** Android's Clock opens with the alarm filled in. */
export const androidAlarmURL = (p) => {
  const at = alertAt(p);
  return 'intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=' + Math.floor(at / 60) +
    ';i.android.intent.extra.alarm.MINUTES=' + at % 60 + ';S.android.intent.extra.alarm.MESSAGE=' + encodeURIComponent(p.name) + ';end';
};
