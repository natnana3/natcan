import { clamp } from './logic.js';
/** Rendered picture for a week (img/week01.webp to week42.webp, square, clear background), centred on 0,0 and 200 units wide. */
const baby = week => `<image href="img/week${String(clamp(week, 1, 42)).padStart(2, '0')}.webp" x="-100" y="-100" width="200" height="200"/>`;
/** Small original drawings for topics, centred on 0,0 and about 120 units wide. */
const SPOT = {
  cycle: Array.from({ length: 12 }, (_, i) => `<circle cx="${(44 * Math.sin(i * Math.PI / 6)).toFixed(1)}" cy="${(-44 * Math.cos(i * Math.PI / 6)).toFixed(1)}" r="${i < 3 ? 10 : 8}" fill="${i < 3 ? '#B82C58' : i > 4 && i < 8 ? '#A585DA' : '#F7B9C7'}"/>`).join('') + '<path d="M0 -20C12 -5 17 2 17 11A17 17 0 0 1 -17 11C-17 2 -12 -5 0 -20Z" fill="#E8698B"/>',
  flower: '<path d="M0 10Q-6 40 0 62" stroke="#8A63CC" stroke-width="6" fill="none" stroke-linecap="round"/>' + [0, 60, 120, 180, 240, 300].map(a => `<ellipse cy="-27" rx="15" ry="24" transform="translate(0 -8) rotate(${a})" fill="${a % 120 ? '#F59DB2' : '#E8698B'}"/>`).join('') + '<circle cy="-8" r="13" fill="#FFF3F0"/>',
  drop: '<path d="M0 -56C30 -20 44 0 44 20A44 44 0 0 1 -44 20C-44 0 -30 -20 0 -56Z" fill="#E8698B"/><path d="M-24 22A24 24 0 0 0 -4 44" stroke="#FFF3F0" stroke-width="7" fill="none" stroke-linecap="round"/>',
  moon: '<path d="M16 -54A56 56 0 1 0 50 26 46 46 0 0 1 16 -54Z" fill="#A585DA"/><circle cx="34" cy="-26" r="6" fill="#E8698B"/><circle cx="52" cy="-4" r="4" fill="#F59DB2"/>',
  bowl: '<circle cx="-22" cy="-16" r="22" fill="#E8698B"/><circle cx="20" cy="-18" r="20" fill="#A585DA"/><circle cx="0" cy="-30" r="17" fill="#F8B7A6"/><path d="M-56 -8H56A56 52 0 0 1 -56 -8Z" fill="#33202C"/>',
  mat: '<rect x="-56" y="6" width="96" height="34" rx="10" fill="#A585DA"/><circle cx="40" cy="23" r="24" fill="#8A63CC"/><circle cx="40" cy="23" r="12" fill="#E9E0F6"/><rect x="-46" y="-42" width="26" height="46" rx="9" fill="#E8698B"/><rect x="-40" y="-52" width="14" height="12" rx="3" fill="#33202C"/>',
  heart: '<path d="M0 48C-70 4 -50 -46 -20 -42 -8 -40 0 -26 0 -22 0 -26 8 -40 20 -42 50 -46 70 4 0 48Z" fill="#E8698B"/><path d="M-32 -16A16 16 0 0 1 -20 -28" stroke="#FFF3F0" stroke-width="7" fill="none" stroke-linecap="round"/>',
  check: '<rect x="-40" y="-52" width="80" height="104" rx="14" fill="#fff"/>' + [-28, 0, 28].map((y, i) => `<circle cx="-20" cy="${y}" r="8" fill="${['#E8698B', '#A585DA', '#F8B7A6'][i]}"/><path d="M-4 ${y}h28" stroke="#33202C" stroke-width="6" stroke-linecap="round"/>`).join(''),
};
const figure = k => typeof k === 'string' ? SPOT[k] : baby(k);
const size = k => typeof k === 'string' ? 1.1 : 1.35;
/** Soft layered backdrop with the figure resting in the middle. */
export function scene(k, w, h, mid, max, id = 's') {
  const s = max / 200 * size(k), x = w / 2;
  return `<defs><radialGradient id="${id}g" cy=".45" r=".75"><stop stop-color="#FFF3F0"/><stop offset=".5" stop-color="#FBD0DA"/><stop offset="1" stop-color="#EFA0B6"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#${id}g)"/>
  <path d="M0 0H${w * .5}Q${w * .1} ${h * .16} 0 ${h * .42}Z" fill="#E8698B" opacity=".22"/><path d="M${w} ${h}H${w * .3}Q${w * .86} ${h * .88} ${w} ${h * .5}Z" fill="#A585DA" opacity=".22"/>
  ${[[.16, .62, 4], [.84, .26, 5], [.76, .14, 3], [.12, .8, 3], [.9, .44, 3]].map(([a, b, r]) => `<circle cx="${w * a}" cy="${h * b}" r="${r}" fill="#fff"/>`).join('')}
  <circle cx="${x}" cy="${mid}" r="${max * .62}" fill="#fff" opacity=".5"/><g transform="translate(${x} ${mid}) scale(${s.toFixed(3)})">${figure(k)}</g>`;
}
const polar = (cx, cy, r, a) => [(cx + r * Math.cos(a)).toFixed(2), (cy + r * Math.sin(a)).toFixed(2)];
function wedge(cx, cy, r1, r2, a1, a2, fill, extra = '') {
  const [x1, y1] = polar(cx, cy, r2, a1), [x2, y2] = polar(cx, cy, r2, a2), [x3, y3] = polar(cx, cy, r1, a2), [x4, y4] = polar(cx, cy, r1, a1);
  return `<path d="M${x1} ${y1}A${r2} ${r2} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r1} ${r1} 0 0 0 ${x4} ${y4}Z" fill="${fill}" ${extra}/>`;
}
/** Half a citrus slice: one segment per week or cycle day, over an arched window. */
export function sliceDial(colors, current, week, label) {
  const n = colors.length, step = Math.PI / n, gap = Math.min(.012, step * .2);
  const segs = colors.map((c, i) => wedge(180, 180, i === current ? 146 : 152, i === current ? 178 : 170, Math.PI + i * step + gap, Math.PI + (i + 1) * step - gap, c, i === current ? 'stroke="#33202C" stroke-width="2"' : '')).join('');
  return `<svg class="dial" viewBox="0 0 360 300" role="img" aria-label="${label}">${segs}<defs><clipPath id="arch"><path d="M42 180a138 138 0 0 1 276 0V276a22 22 0 0 1-22 22H64a22 22 0 0 1-22-22Z"/></clipPath></defs><g clip-path="url(#arch)"><svg x="42" y="42" width="276" height="258">${scene(week, 276, 258, 132, 168, 'd')}</svg></g></svg>`;
}
export function buildDial(pct) {
  const n = 12, on = Math.round(pct / 100 * n);
  return `<svg viewBox="0 0 240 240" class="slice" aria-hidden="true"><circle cx="120" cy="120" r="116" fill="#F59DB2"/><circle cx="120" cy="120" r="106" fill="#FFF3F0"/>${Array.from({ length: n }, (_, i) => wedge(120, 120, 16, 98, -Math.PI / 2 + i * Math.PI / 6 + .05, -Math.PI / 2 + (i + 1) * Math.PI / 6 - .05, i < on ? '#E8698B' : '#FAE3E4', 'stroke-linejoin="round"')).join('')}</svg>`;
}
export const logo = (s = 28) => `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 18C36 24 36 40 24 45 12 40 12 24 24 18Z" fill="#F59DB2"/><path d="M24 20V10" stroke="#B82C58" stroke-width="3" stroke-linecap="round"/><path d="M24 12C25 4 33 2 39 4 38 11 31 14 24 12Z" fill="#B82C58"/><path d="M24 13C22 7 16 5 10 7 12 13 18 15 24 13Z" fill="#A585DA"/></svg>`;
const FACES = [['#F59DB2', '#FFF3F0'], ['#E8698B', '#FFE9DC'], ['#A585DA', '#F3ECFC'], ['#B82C58', '#FDDDD3'], ['#9DB7D5', '#FFFFFF'], ['#C9B26B', '#FFF3F0']];
export const FACE_NAMES = ['Lemon', 'Apricot', 'Lime', 'Pear', 'Blueberry', 'Quince'];
export const avatar = (i, s = 48) => { const [bg, f] = FACES[i]; return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="${bg}"/><ellipse cx="24" cy="28" rx="${13 + i % 3}" ry="${14 - i % 2 * 2}" fill="${f}"/><path d="M24 15C25 8 31 7 35 9 33 14 29 16 24 15Z" fill="#33202C"/><circle cx="19" cy="27" r="1.8" fill="#33202C"/><circle cx="29" cy="27" r="1.8" fill="#33202C"/><path d="M20 32q4 4 8 0" fill="none" stroke="#33202C" stroke-width="1.8" stroke-linecap="round"/></svg>`; };
export const picture = (k, h = 260) => `<svg viewBox="0 0 360 ${h}" class="art" aria-hidden="true"><defs><clipPath id="pc"><rect width="360" height="${h}" rx="28"/></clipPath></defs><g clip-path="url(#pc)">${scene(k, 360, h, h * .5, h * .68, 'p')}</g></svg>`;
export const thumb = k => `<svg viewBox="0 0 120 90" class="thumb" aria-hidden="true">${typeof k === 'string' ? '<circle cx="60" cy="50" r="38" fill="#fff" opacity=".55"/>' : ''}<g transform="translate(60 ${typeof k === 'string' ? 50 : 45}) scale(${typeof k === 'string' ? .52 : .43})">${figure(k)}</g></svg>`;
const I = {
  x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', cal: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM4 10h16M8 3v4M16 3v4', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4ZM10 21h4',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4Z', book: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14', note: 'M5 4h14v12l-5 5H5ZM14 21v-5h5M8 9h8M8 13h5', pair: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a3.3 3.3 0 0 1 0 6.3M18.500 14.500c2 .9 3.500 2.700 3.500 5.500',
  doc: 'M6 3h9l4 4v14H6ZM9 13h7M12.500 9.500v7', chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6', loop: 'M20 12a8 8 0 1 1-3-6.200M20 3v5h-5', slide: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', lock: 'M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3', save: 'M7 4h10v16l-5-4-5 4Z', box: 'M4 8l8-4 8 4v8l-8 4-8-4ZM4 8l8 4 8-4M12 12v8',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.500l4.500 4.500L19 7', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8v.1', pen: 'M5 19l1-4L16 5l3 3L9 18Z', bin: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7', drop: 'M12 4c4 5 6 7.500 6 10.500a6 6 0 0 1-12 0C6 11.500 8 9 12 4Z', step: 'M8 13c-2-3-3-9 0-9s4 5 2 9ZM8 16h2.500v3a1.500 1.500 0 0 1-3 0ZM16 16c2-3 3-8 0-8s-4 4-2 8ZM13.500 18H16v1.500a1.300 1.300 0 0 1-2.500 0Z',
};
export const icon = (n, s = 24) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
