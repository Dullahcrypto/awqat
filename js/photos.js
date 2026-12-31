// Real skies, one for each prayer. All are free to use under the Unsplash License (unsplash.com/license).
// They load from Unsplash's own image host. The service worker keeps them for offline use.
const BASE = 'https://images.unsplash.com/';
export const PHOTOS = {
  fajr: { id: 'photo-1531804308561-b6438d25a810', page: 'badshahi-mosque-minaret-in-lahore-6Ppkk8rIhvk', by: 'Nouman Younas', what: 'A minaret under the stars, Lahore' },
  day: { id: 'photo-1765892272462-bad4a8ba0fb9', page: 'mosque-with-green-dome-and-tall-minarets-under-blue-sky-rxk0urG5ZLc', by: 'Tibvia', what: 'The green dome, Madinah' },
  asr: { id: 'photo-1745863676110-e7494bf3a9ea', page: 'a-mosque-silhouetted-against-a-sunset-sky-5Pb_LB4rP_c', by: 'Nader Ayman', what: 'A mosque in late afternoon light' },
  maghrib: { id: 'photo-1563300365-9c77e472e7a5', page: 'silhouette-of-dome-building-ECctP9oPtio', by: 'Simon Infanger', what: 'A dome at sunset' },
  isha: { id: 'photo-1641425296674-361323661650', page: 'a-view-of-a-city-at-night-with-the-moon-in-the-sky-YkSjxGmrdX8', by: 'Ahmed Mulla', what: 'A crescent over a lit mosque' },
  quran: { id: 'photo-1792317917359-651cf84b0bc6', page: 'open-quran-on-wooden-stand-GxwVoQnRbp8', by: 'AmirHadi Manavi Moghadam', what: 'An open Qur’an' },
  kaaba: { id: 'photo-1553755088-ef1973c7b4a1', page: 'kaaba-mecca-IAwnp88Fz8Y', by: 'Haidan', what: 'The Kaaba, Makkah' }
};
export const pic = (k, w) => `${BASE}${PHOTOS[k].id}?w=${w}&q=70&fm=webp`;
export const creditURL = (k) => 'https://unsplash.com/photos/' + PHOTOS[k].page;
export const img = (k, w, cls = '') => `<img class="${cls}" src="${pic(k, w)}" crossorigin="anonymous" alt="" loading="lazy" onerror="this.remove()">`;
const big = () => (innerWidth >= 900 ? 2000 : 1200);

/** Puts the photo for this part of the day in the hero, fading over the one before it. */
export function showPhoto(phase) {
  const box = document.querySelector('.shots');
  if (!box || box.dataset.now === phase) return;
  box.dataset.now = phase;
  const el = new Image();
  el.crossOrigin = 'anonymous'; el.alt = ''; el.className = 'shot'; el.dataset.p = phase;
  el.onload = () => { if (box.dataset.now !== phase) return; box.classList.remove('plain'); box.append(el); void el.offsetWidth; el.classList.add('on'); setTimeout(() => box.querySelectorAll('.shot').forEach((x) => x !== el && x.remove()), 900); };
  el.onerror = () => { if (box.dataset.now === phase) { box.classList.add('plain'); box.querySelectorAll('.shot').forEach((x) => x.remove()); } };
  el.src = pic(phase, big());
}
let fetched = false;
/** Gets the other skies ready, so moving between prayers never waits. */
export function preload() {
  if (fetched) return; fetched = true;
  setTimeout(() => ['fajr', 'day', 'asr', 'maghrib', 'isha'].forEach((k) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = pic(k, big()); }), 1500);
}
