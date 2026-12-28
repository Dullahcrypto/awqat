import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
globalThis.navigator ?? Object.defineProperty(globalThis, 'navigator', { value: { userAgent: '', platform: '', maxTouchPoints: 0 } });
const A = await import('../js/alerts.js');
const { store } = await import('../js/store.js');
const { left, schedule } = await import('../js/prayer.js');

const T = (iqama) => ({ adhan: '', iqama });
const board = (extra = {}) => { mem.clear(); store.set('snaps', [{ id: 'a', times: { fajr: T('05:40'), dhuhr: T('13:15'), asr: T('16:00'), maghrib: T('18:30'), isha: T('19:45'), ...extra } }]); store.set('activeSnap', 'a'); };

test('Fajr rings 10 minutes early, then once more', () => {
  board();
  assert.deepEqual(A.loudTimes(), ['05:30', '05:35']);
  assert.equal(A.shortcutURL(), 'shortcuts://run-shortcut?name=Awqat&input=text&text=05%3A30%0A05%3A35');
  store.set('backup', false); assert.deepEqual(A.loudTimes(), ['05:30']);
  store.set('lead', 0); assert.deepEqual(A.loudTimes(), ['05:40']);
});
test('an alarm before midnight wraps round', () => {
  board({ isha: T('00:05') }); store.set('modes', { isha: 'loud' });
  assert.deepEqual(A.loudTimes(), ['23:55']);
});
test('it knows when the board moved', () => {
  board(); assert.equal(A.loudState(), 'new');
  A.markLoudSet(); assert.equal(A.loudState(), 'set');
  board({ fajr: T('05:45') }); store.set('loudSet', ['05:30', '05:35']); assert.equal(A.loudState(), 'old');
  store.set('modes', {}); assert.equal(A.loudState(), 'old');
  store.set('loudSet', []); assert.equal(A.loudState(), 'none');
});
test('Friday gets its own reminder only when the board has one', () => {
  board(); assert.deepEqual(A.quietAlerts().map((q) => [q.key, q.at, q.days]), [['dhuhr', 785, null], ['asr', 950, null], ['maghrib', 1100, null], ['isha', 1175, null]]);
  board({ jumuah: T('13:45') });
  assert.deepEqual(A.quietAlerts().slice(0, 2).map((q) => [q.key, q.at, q.days]), [['dhuhr', 785, [0, 1, 2, 3, 4, 6]], ['jumuah', 815, [5]]]);
  store.set('modes', { dhuhr: 'loud' }); assert.deepEqual(A.loudTimes(), ['13:05'], 'the same on every day of the week');
});
test('the calendar file repeats each reminder on the right days', () => {
  board({ jumuah: T('13:45') }); store.set('extras', { kahf: true, fasts: true });
  const f = A.calendarFile(new Date(2026, 11, 28, 9));
  assert.match(f, /DTSTART:20261228T130500\r\n.*\r\nRRULE:FREQ=WEEKLY;BYDAY=SU,MO,TU,WE,TH,SA\r\nSUMMARY:Dhuhr in 10 minutes/);
  assert.match(f, /DTSTART:20270101T133500\r\n.*\r\nRRULE:FREQ=WEEKLY;BYDAY=FR\r\nSUMMARY:Jumu’ah in 10 minutes/);
  assert.match(f, /DTSTART:20261230T203000\r\n.*\r\nRRULE:FREQ=WEEKLY;BYDAY=SU,WE\r\nSUMMARY:Sunnah fast tomorrow/);
  assert.equal(f.match(/BEGIN:VEVENT/g).length, 7); assert.ok(!f.includes('Fajr'));
});
test('time left reads like speech', () => {
  assert.deepEqual([60e3, 61e3, 36e5, 5.5 * 36e5].map(left), ['in 1 minute', 'in 2 minutes', 'in 1 h', 'in 5 h 30 min']);
});
test('calculated times are used until there is a board', () => {
  mem.clear(); const s = schedule(new Date(2026, 11, 28)); assert.equal(s.length, 6); assert.ok(s.every((p) => !p.iqama)); assert.equal(A.loudTimes().length, 2);
});
