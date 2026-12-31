// Small UI helpers and icons
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const sv = (d, w = 22, extra = '') => `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const I = {
  camera: (w) => sv('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', w),
  scan: (w) => sv('<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3"/><circle cx="12" cy="12" r="3"/>', w),
  back: (w) => sv('<path d="M15 5l-7 7 7 7"/>', w),
  close: (w) => sv('<path d="M6 6l12 12M18 6L6 18"/>', w),
  compass: (w) => sv('<circle cx="12" cy="12" r="9"/><path d="M15 9l-2 5-4 1 2-5z"/>', w),
  book: (w) => sv('<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/>', w),
  gallery: (w) => sv('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>', w),
  play: (w = 16) => `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>`,
  bell: (w) => sv('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>', w),
  loud: (w) => sv('<path d="M7.5 16v-4.5a4.5 4.5 0 0 1 9 0V16l1.2 1.6H6.3z"/><path d="M10.5 20.5h3M4.2 7.5a8 8 0 0 0 0 7M19.8 7.5a8 8 0 0 1 0 7"/>', w),
  off: (w) => sv('<path d="M7 7.6A6 6 0 0 0 6 11v5l-1.5 2H17M9 5.8A6 6 0 0 1 18 11v4M10 21h4M4 4l16 16"/>', w),
  check: (w) => sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>', w),
  minus: (w) => sv('<path d="M5 12h14"/>', w),
  plus: (w) => sv('<path d="M5 12h14M12 5v14"/>', w),
  grid: (w) => sv('<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>', w),
  gear: (w) => sv('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', w),
  chev: (w = 18) => sv('<path d="M9 5l7 7-7 7"/>', w),
  shuffle: (w) => sv('<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>', w),
  loc: (w) => sv('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', w),
  palette: (w) => sv('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.4-9-7.4z"/><circle cx="7.5" cy="11.5" r="1.2"/><circle cx="10.5" cy="7.5" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>', w),
  ext: (w = 16) => sv('<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', w)
};

let tt;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600);
}

export const backbar = (title, href = '#/') => `<div class="back"><a class="iconbtn" href="${href}" aria-label="Back">${I.back(20)}</a><h1 class="h2" style="margin:0">${esc(title)}</h1></div>`;

export function hijri(d = new Date(), lang = 'en') {
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-GB-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d).replace(/ AH$/, '');
  } catch { return ''; }
}
export function hijriParts(d) {
  try {
    const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
    const g = (t) => +(p.find((x) => x.type === t) || {}).value;
    return { day: g('day'), month: g('month'), year: g('year') };
  } catch { return { day: 0, month: 0, year: 0 }; }
}

// name, note, colors shown
export const LOOKS = [
  ['sky', 'Sky', 'The color follows the prayer', ['#26357C', '#3B6CC0', '#D9591C']],
  ['clay', 'Clay', 'White and red clay', ['#F9DFCF', '#B23A17']],
  ['ink', 'Ink & Brass', 'Near black and brass', ['#0B0F1C', '#E3AE47']],
  ['paper', 'Paper', 'Plain, with green', ['#FFFFFF', '#0A6B47']],
  ['auto', 'Auto', 'Changes look through the day', ['#FFFFFF', '#B23A17', '#0B0F1C']]
];
export const looks = (current) => `<div class="looks" role="group" aria-label="Look">${LOOKS.map(([k, n, d, c]) =>
  `<button data-act="theme" data-v="${k}" aria-pressed="${current === k}"><span class="dots">${c.map((x) => `<i style="background:${x}"></i>`).join('')}</span><span><b>${n}</b><small>${d}</small></span>${current === k ? I.check(20) : ''}</button>`).join('')}</div>`;
export const lookSheet = (current) => `<div class="sheet-bg" data-act="closesheet"></div><div class="sheet" role="dialog" aria-label="Choose a look"><h2 class="h2">Choose a look</h2>${looks(current)}<button class="btn" data-act="closesheet">Done</button></div>`;

const fi = (d) => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const FEATURE_ICON = {
  hadith: fi('<path d="M6 3h9l3 3v15H6z"/><path d="M15 3v3h3"/><path d="M9 11h6M9 14.5h6M9 18h3.5"/>'),
  sirah: fi('<path d="M9 4L3.5 6.5v13L9 17l6 2.5 5.5-2.5V4L15 6.5z"/><path d="M9 4v13M15 6.5v13"/>'),
  duas: fi('<path d="M11 20.5l-4.4-3.2a4 4 0 0 1-1.6-3V8.5a1.4 1.4 0 0 1 2.8 0v3.3l2.4 2.6a3 3 0 0 1 .8 2z"/><path d="M13 20.5l4.4-3.2a4 4 0 0 0 1.6-3V8.5a1.4 1.4 0 0 0-2.8 0v3.3l-2.4 2.6a3 3 0 0 0-.8 2z"/><path d="M12 3v3M9 4.2l1 1.8M15 4.2l-1 1.8"/>'),
  tasbih: fi('<circle cx="12" cy="5" r="2"/><circle cx="6.5" cy="8.5" r="2"/><circle cx="17.5" cy="8.5" r="2"/><circle cx="6.5" cy="14" r="2"/><circle cx="17.5" cy="14" r="2"/><circle cx="12" cy="17" r="2"/><path d="M12 19v3"/>'),
  names: fi('<path d="M12 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 8.3l5-.7z"/>'),
  news: fi('<rect x="3" y="5" width="14" height="14" rx="1.5"/><path d="M17 9h3v8.5a1.5 1.5 0 0 1-3 0"/><path d="M6 9h8M6 12.5h8M6 16h5"/>'),
  watch: fi('<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M10.5 9.5l4 2.5-4 2.5z"/>'),
  calendar: fi('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  zakat: fi('<path d="M18 6L6 18"/><circle cx="7.5" cy="7.5" r="2.2"/><circle cx="16.5" cy="16.5" r="2.2"/>'),
  times: fi('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  saved: fi('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  pro: fi('<circle cx="12" cy="9" r="5.5"/><path d="M8.8 13.6L7.5 21l4.5-2.5 4.5 2.5-1.3-7.4"/>'),
  photos: fi('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>'),
  settings: fi('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>')
};

// Each feature has its own color. White on every one passes 4.5 to 1.
const TINT = { hadith: '#0B7A55', sirah: '#BC4B0C', duas: '#B4235A', tasbih: '#1F5FBF', names: '#8A5A00', news: '#1F5FBF', watch: '#BF2B2B', calendar: '#0B7A55', zakat: '#8A5A00', times: '#0A6F80', saved: '#B4235A', pro: '#8A5A00', photos: '#0A6F80', settings: '#4A5568' };
export const tileIcon = (k) => `<i class="ti" style="background:${TINT[k]}">${FEATURE_ICON[k]}</i>`;
