const s = (d, o = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${o}>${d}</svg>`, L = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
export const CREST = [
  s('<g fill="currentColor">' + [0, 72, 144, 216, 288].map(a => `<ellipse cx="12" cy="6.6" rx="3.5" ry="4.8" transform="rotate(${a} 12 12)"/>`).join('') + '</g><circle cx="12" cy="12" r="2.1" fill="var(--k)"/>'),
  s('<path fill="currentColor" d="M12 2C5.500 7 5 14.500 12 22 19 14.500 18.500 7 12 2Z"/><path d="M12 7v13" stroke="var(--k)" stroke-width="1.500"/>'),
  s('<circle cx="12" cy="12" r="4.600" fill="currentColor"/><g fill="currentColor">' + Array.from({ length: 8 }, (_, i) => `<path d="M12 1.500l1.900 4h-3.800z" transform="rotate(${i * 45} 12 12)"/>`).join('') + '</g>'),
  s(`<g ${L} stroke-width="2.600"><path d="M3 7.500c3-3 6-3 9 0s6 3 9 0M3 12.500c3-3 6-3 9 0s6 3 9 0M3 17.500c3-3 6-3 9 0s6 3 9 0"/></g>`),
];
export const I = {
  pause: s('<path fill="currentColor" d="M6 4.500h4v15H6zM14 4.500h4v15h-4z"/>'), view: s(`<g ${L}><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></g>`), fast: s('<path fill="currentColor" d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/>'),
  back: s(`<path ${L} d="M15 5l-7 7 7 7"/>`), lock: s(`<rect x="5" y="10.500" width="14" height="10" rx="2.500" fill="currentColor"/><path ${L} d="M8 10V7.500a4 4 0 018 0V10"/>`), sound: s(`<path fill="currentColor" d="M3 9.500h4L12 5v14l-5-4.500H3z"/><path ${L} d="M15.500 9a4.200 4.200 0 010 6M18 6a8.500 8.500 0 010 12"/>`),
};
export const die = (n, c = '') => { const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n] ?? []; return `<svg class="die ${c}" viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="5.500" fill="#fff5df" stroke="#0003"/>${P.map(i => `<circle cx="${6.4 + (i % 3) * 5.6}" cy="${6.4 + (i / 3 | 0) * 5.6}" r="2.100" fill="#2b1d12"/>`).join('')}</svg>`; };
