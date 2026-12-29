import { clamp } from './logic.js';
const leaf = (x, y, s, dir, fill = '#3F8F5F') => `<path transform="translate(${x} ${y}) scale(${dir * s / 20} ${s / 20})" d="M0 0C4-13 17-17 27-13 25-3 14 5 0 0Z" fill="${fill}"/>`;
/** The pip grows with the week: seed, root, sprout, stem, tree, blossom, fruit. */
export function plant(week, cx, g, max = 150) {
  const p = clamp((week - 4) / 36, 0, 1), h = week < 5 ? 0 : 12 + (max - 12) * p ** 0.85;
  let o = '';
  const roots = week < 3 ? 0 : 6 + 26 * p + week * .3;
  if (roots) for (const [dx, k] of [[0, 1], [-.7, .75], [.7, .75], [-1.3, .5], [1.3, .5]].slice(0, week < 8 ? 1 : week < 16 ? 3 : 5))
    o += `<path d="M${cx} ${g + 24}q${dx * roots * .3} ${roots * k * .6} ${dx * roots} ${roots * k}" fill="none" stroke="#D9C79A" stroke-width="${1.5 + p}" stroke-linecap="round"/>`;
  o += `<g transform="translate(${cx} ${g + 18}) rotate(-20)"><path d="M0-13C10-7 11 7 0 12-11 7-10-7 0-13Z" fill="#F7E2A4" stroke="#C99A2E" stroke-width="1.5"/>${week >= 3 ? '<path d="M0-12Q-3 0 0 11" stroke="#C99A2E" fill="none" stroke-width="1.2"/>' : ''}</g>`;
  if (!h) return o;
  const top = g - h, sway = Math.sin(week) * 5;
  if (week >= 22) {
    const r = 18 + (week - 22) * 1.75, cy = top + r * .35;
    for (const [dx, dy, k, f] of [[-.75, .3, .8, '#2B7A54'], [.75, .3, .8, '#2B7A54'], [0, -.2, 1, '#35895C'], [-.35, .1, .6, '#4C9F6C'], [.4, .35, .55, '#4C9F6C']])
      o += `<circle cx="${cx + dx * r}" cy="${cy + dy * r}" r="${r * k}" fill="${f}"/>`;
  }
  o += `<path d="M${cx} ${g + 8}C${cx - sway} ${g - h * .3} ${cx + sway} ${g - h * .7} ${cx} ${top}" fill="none" stroke="${week > 20 ? '#7A5B3A' : '#4C8A4F'}" stroke-width="${2.5 + 7 * p}" stroke-linecap="round"/>`;
  const n = clamp(1 + Math.floor((week - 5) / 3), 1, 6);
  for (let i = 0; i < n; i++) {
    const y = top + (h * .8) * (i / n), s = (9 + 15 * p) * (.75 + .25 * i / n);
    o += leaf(cx, y, s, 1, i % 2 ? '#3F8F5F' : '#5AAA6C') + leaf(cx, y + 3, s, -1, i % 2 ? '#5AAA6C' : '#3F8F5F');
  }
  const spots = [[-26, 8], [24, 0], [2, 22], [-8, -18], [36, 24], [-40, 28], [14, -26]];
  const k = 1 + clamp((week - 30) / 16, 0, .7);
  if (week >= 24 && week < 34) for (const [x, y] of spots.slice(0, week - 23)) o += `<g transform="translate(${cx + x} ${top + y})">${[0, 72, 144, 216, 288].map(a => `<ellipse rx="2.6" ry="4.6" cy="-4" transform="rotate(${a})" fill="#fff"/>`).join('')}<circle r="2.2" fill="#F4B62C"/></g>`;
  if (week >= 34) for (const [x, y] of spots.slice(0, Math.min(7, week - 32))) o += `<g transform="translate(${cx + x * k * .9} ${top + y * k * .9 + 6})"><circle r="${6 + (week - 34) * .55}" fill="#F4B62C"/><circle r="2" cx="-2.5" cy="-3" fill="#FBE3A6"/></g>`;
  return o;
}
const SKY = [['#234A41', '#6E9B7C'], ['#F9D66B', '#FBEFC9'], ['#F08A5D', '#FBE3A6']];
/** Full landscape. `ground` is the horizon; w/h are the drawing size. */
export function scene(week, w, h, ground, max, id = 's') {
  const t = week < 5 ? 0 : week < 28 ? 1 : 2, [a, b] = SKY[t], sx = w * (.16 + .68 * week / 42), sy = ground * (.36 - .16 * Math.sin(Math.PI * week / 42));
  return `<defs><linearGradient id="${id}g" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#${id}g)"/><circle cx="${sx}" cy="${sy}" r="${w * .07}" fill="${t ? '#FFF7DC' : '#FBE3A6'}" opacity=".9"/>
  <path d="M0 ${ground - 26}Q${w * .25} ${ground - 60} ${w * .55} ${ground - 22}T${w} ${ground - 40}V${h}H0Z" fill="#8DB580" opacity=".7"/>
  <path d="M0 ${ground}Q${w / 2} ${ground - 14} ${w} ${ground}V${h}H0Z" fill="#5B4632"/><path d="M0 ${ground}Q${w / 2} ${ground - 14} ${w} ${ground}v7Q${w / 2} ${ground - 7} 0 ${ground + 7}Z" fill="#4C8A4F"/>
  ${plant(week, w / 2, ground - 4, max)}`;
}
const polar = (cx, cy, r, a) => [(cx + r * Math.cos(a)).toFixed(2), (cy + r * Math.sin(a)).toFixed(2)];
function wedge(cx, cy, r1, r2, a1, a2, fill, extra = '') {
  const [x1, y1] = polar(cx, cy, r2, a1), [x2, y2] = polar(cx, cy, r2, a2), [x3, y3] = polar(cx, cy, r1, a2), [x4, y4] = polar(cx, cy, r1, a1);
  return `<path d="M${x1} ${y1}A${r2} ${r2} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r1} ${r1} 0 0 0 ${x4} ${y4}Z" fill="${fill}" ${extra}/>`;
}
/** Half a citrus slice: one segment per week or cycle day, over an arched window. */
export function sliceDial(colors, current, week, label) {
  const n = colors.length, step = Math.PI / n, gap = Math.min(.012, step * .2);
  const segs = colors.map((c, i) => wedge(180, 180, i === current ? 146 : 152, i === current ? 178 : 170, Math.PI + i * step + gap, Math.PI + (i + 1) * step - gap, c, i === current ? 'stroke="#17352E" stroke-width="2"' : '')).join('');
  return `<svg class="dial" viewBox="0 0 360 300" role="img" aria-label="${label}">${segs}<defs><clipPath id="arch"><path d="M42 180a138 138 0 0 1 276 0V276a22 22 0 0 1-22 22H64a22 22 0 0 1-22-22Z"/></clipPath></defs><g clip-path="url(#arch)"><svg x="42" y="42" width="276" height="258">${scene(week, 276, 258, 200, 128, 'd')}</svg></g></svg>`;
}
export function buildDial(pct) {
  const n = 12, on = Math.round(pct / 100 * n);
  return `<svg viewBox="0 0 240 240" class="slice" aria-hidden="true"><circle cx="120" cy="120" r="116" fill="#F4B62C"/><circle cx="120" cy="120" r="106" fill="#FFF7DC"/>${Array.from({ length: n }, (_, i) => wedge(120, 120, 16, 98, -Math.PI / 2 + i * Math.PI / 6 + .05, -Math.PI / 2 + (i + 1) * Math.PI / 6 - .05, i < on ? '#F08A5D' : '#F3E6C0', 'stroke-linejoin="round"')).join('')}</svg>`;
}
export const logo = (s = 28) => `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 18C36 24 36 40 24 45 12 40 12 24 24 18Z" fill="#F4B62C"/><path d="M24 20V10" stroke="#1D6B52" stroke-width="3" stroke-linecap="round"/><path d="M24 12C25 4 33 2 39 4 38 11 31 14 24 12Z" fill="#1D6B52"/><path d="M24 13C22 7 16 5 10 7 12 13 18 15 24 13Z" fill="#5AAA6C"/></svg>`;
const FACES = [['#F4B62C', '#FFF7DC'], ['#F08A5D', '#FFE9DC'], ['#5AAA6C', '#EAF5E4'], ['#1D6B52', '#FBE3A6'], ['#9DB7D5', '#FFFFFF'], ['#C9B26B', '#FFF7DC']];
export const FACE_NAMES = ['Lemon', 'Apricot', 'Lime', 'Pear', 'Blueberry', 'Quince'];
export const avatar = (i, s = 48) => { const [bg, f] = FACES[i]; return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="${bg}"/><ellipse cx="24" cy="28" rx="${13 + i % 3}" ry="${14 - i % 2 * 2}" fill="${f}"/><path d="M24 15C25 8 31 7 35 9 33 14 29 16 24 15Z" fill="#17352E"/><circle cx="19" cy="27" r="1.8" fill="#17352E"/><circle cx="29" cy="27" r="1.8" fill="#17352E"/><path d="M20 32q4 4 8 0" fill="none" stroke="#17352E" stroke-width="1.8" stroke-linecap="round"/></svg>`; };
/** Potting bench used on the questionnaire intro. */
export const bench = () => `<svg viewBox="0 0 360 260" class="art" aria-hidden="true"><rect width="360" height="260" rx="28" fill="#FBE3A6"/><rect y="190" width="360" height="70" fill="#C98F5A"/><rect y="190" width="360" height="8" fill="#A9713F"/>
<g transform="translate(40 82)"><path d="M0 40h74v62a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8Z" fill="#1D6B52"/><path d="M74 56l34-26 6 8-40 40" fill="#1D6B52"/><path d="M4 42C2 4 66 2 70 42" fill="none" stroke="#17352E" stroke-width="7"/></g>
<g transform="translate(176 118)"><path d="M0 16h62l-8 58H8Z" fill="#F08A5D"/><rect x="-5" y="6" width="72" height="16" rx="4" fill="#D96F43"/>${leaf(31, 8, 30, 1)}${leaf(31, 8, 30, -1, '#5AAA6C')}<path d="M31 10v-28" stroke="#4C8A4F" stroke-width="4"/>${leaf(31, -14, 20, 1, '#5AAA6C')}</g>
<g transform="translate(268 104) rotate(7)"><rect width="58" height="82" rx="5" fill="#fff"/><rect width="58" height="20" rx="5" fill="#F4B62C"/><path d="M29 34C40 42 40 58 29 64 18 58 18 42 29 34Z" fill="#F7E2A4" stroke="#C99A2E" stroke-width="2"/></g></svg>`;
export const picture = (week, h = 260) => `<svg viewBox="0 0 360 ${h}" class="art" aria-hidden="true"><defs><clipPath id="pc"><rect width="360" height="${h}" rx="28"/></clipPath></defs><g clip-path="url(#pc)">${scene(week, 360, h, h * .76, h * .5, 'p')}</g></svg>`;
export const thumb = week => `<svg viewBox="0 0 120 90" class="thumb" aria-hidden="true"><ellipse cx="60" cy="84" rx="56" ry="25" fill="#17352E" opacity=".15"/><g transform="translate(60 60) scale(.4)">${plant(week, 0, 0, 96)}</g></svg>`;
const I = {
  x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', cal: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM4 10h16M8 3v4M16 3v4', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4ZM10 21h4',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4Z', book: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14', note: 'M5 4h14v12l-5 5H5ZM14 21v-5h5M8 9h8M8 13h5', pair: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a3.3 3.3 0 0 1 0 6.3M18.500 14.500c2 .9 3.500 2.700 3.500 5.500',
  doc: 'M6 3h9l4 4v14H6ZM9 13h7M12.500 9.500v7', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', loop: 'M20 12a8 8 0 1 1-3-6.200M20 3v5h-5', slide: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', lock: 'M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3', save: 'M7 4h10v16l-5-4-5 4Z', box: 'M4 8l8-4 8 4v8l-8 4-8-4ZM4 8l8 4 8-4M12 12v8',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.500l4.500 4.500L19 7', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8v.1', pen: 'M5 19l1-4L16 5l3 3L9 18Z', bin: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', drop: 'M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4Z', step: 'M8 13c-2-3-3-9 0-9s4 5 2 9ZM8 16h2.500v3a1.500 1.500 0 0 1-3 0ZM16 16c2-3 3-8 0-8s-4 4-2 8ZM13.500 18H16v1.500a1.300 1.300 0 0 1-2.500 0Z',
};
export const icon = (n, s = 24) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
