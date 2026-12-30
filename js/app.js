import * as L from './logic.js';
import * as DB from './store.js';
import * as D from './data.js';
import * as A from './art.js';
const { icon } = A;
let S = DB.load(), locked = !!S.pin, hiddenAt = 0, pinBuf = '', pinFirst = '', fails = 0, blockedUntil = 0, buildTimer = 0;
let ui = { month: null, sel: null, edit: false, pick: 0, filter: 'For you', range: 3 };
const $ = q => document.querySelector(q), app = $('#app'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => L.isoLocal();
const hhmm = () => { const d = new Date(); return `${L.pad(d.getHours())}:${L.pad(d.getMinutes())}`; };
const path = () => location.hash.slice(1) || '/today';
const go = (p, replace) => { if (path() === p) return render(); replace ? location.replace('#' + p) : location.hash = p; };
const keep = () => { if (!DB.save(S)) toast('Could not save. Your phone may be out of space or in private browsing.'); };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const isPreg = () => S.goal === 'pregnancy' && !!S.preg.lmp;
const preg = (d = today()) => L.pregnancy(S.preg.lmp, d);
const log = d => S.logs[d] || { moods: [], symptoms: [], flow: '', weight: null, steps: 0, water: 0, note: '' };
const setLog = (d, patch) => { S.logs[d] = { ...log(d), ...patch }; keep(); };
const hasLog = d => { const l = S.logs[d]; return !!l && !!(l.moods.length || l.symptoms.length || l.flow || l.weight || l.steps || l.water || l.note); };
const kg = v => S.units === 'metric' ? `${v.toFixed(1)} kg` : `${(v * 2.20462).toFixed(1)} lb`;
const long = { weekday: 'long', day: 'numeric', month: 'long' }, full = { day: 'numeric', month: 'long', year: 'numeric' };
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2800); }
function ask(title, html, buttons) {
  dlg.innerHTML = `<h2 id="dlgt">${title}</h2>${html}${buttons.map((b, i) => `<button class="btn ${b[2] || (i ? 'alt' : '')}" data-dlg="${i}">${b[0]}</button>`).join('')}`;
  dlg.onclick = e => { const b = e.target.closest('[data-dlg]'); if (!b) return; const f = buttons[b.dataset.dlg][1]; if (f && f() === false) return; dlg.close(); };
  if (!dlg.open) dlg.showModal();
}
async function deliver(name, type, text, title) {
  const file = new File([text], name, { type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(`${name} saved to your downloads`);
}
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { ask('Copy this text', `<textarea readonly>${esc(text)}</textarea><p></p>`, [['Done']]); } }
async function shareText(title, text) { if (navigator.share) { try { await navigator.share({ title, text }); } catch (e) { if (e.name !== 'AbortError') copy(text); } } else copy(text); }

/* ---------- shared pieces ---------- */
const bar = (title, to, ico = 'back', extra = '') => `<header class="bar"><button class="ib solid" data-go="${to}" aria-label="${ico === 'x' ? 'Close' : 'Back'}">${icon(ico)}</button><h1>${title}</h1>${extra}</header>`;
const tabs = on => `<nav class="tabs" aria-label="Main">${[['today', 'home', 'Today'], ['learn', 'book', 'Learn'], ['notes', 'note', 'Notes'], ['partner', 'pair', 'Partner']].map(([p, i, t]) => `<button data-go="/${p}" ${on === p ? 'aria-current="page"' : ''}>${icon(i)}${t}</button>`).join('')}</nav>`;
const tab = (on, html) => `<main class="tabbed">${html}</main>${tabs(on)}`;
const page = html => `<main>${html}</main>`;
const fill = html => `<main class="fill">${html}</main>`;
const row = (i, t, to, sub = '') => `<button class="row" data-go="${to}"><span class="badge">${icon(i, 22)}</span><span class="grow">${t}${sub ? `<br><span class="mute small">${sub}</span>` : ''}</span>${icon('next', 20)}</button>`;
const goals = act => `<div class="goals">${[['cycle', 'Follow my cycle', 'cycle'], ['conceive', 'Try for a baby', 'flower'], ['pregnancy', 'Follow a pregnancy', 34]].map(([g, t, w]) => `<button type="button" class="goal" data-act="${act}" data-v="${g}" aria-pressed="${(act === 'setupGoal' ? ui.goal : S.goal) === g}">${A.thumb(w)}${t}</button>`).join('')}</div>`;
const suited = () => D.ARTICLES.filter(a => a.for.includes(S.goal) && !(a.tag === 'first' && S.preg.first === false) && !(a.tag === 'again' && S.preg.first !== false))
  .map(a => ({ a, s: (a.tag === 'calm' && ['Most weeks', 'Most days'].includes(S.preg.stress) ? 3 : 0) + (a.tag === 'food' && S.preg.diet && S.preg.diet !== D.DIETS[0] ? 2 : 0) + (['first', 'again'].includes(a.tag) ? 1 : 0) })).sort((x, y) => y.s - x.s).map(x => x.a);
const tile = (a, wide) => `<button class="tile ${a.tone} ${wide ? 'wide' : ''} ${S.read.includes(a.id) ? '' : 'unread'}" data-go="/article/${a.id}"><span>${a.title}</span>${wide ? `<span class="mute small">${a.topic} · ${a.mins} min read</span>` : ''}${A.thumb(a.art)}</button>`;
const refs = r => `<details><summary>Sources ${icon('next', 18)}</summary>${r.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</details>`;
const saveBtn = id => `<button class="ib solid" data-act="save" data-v="${id}" aria-label="Save for later" aria-pressed="${S.saved.includes(id)}" style="${S.saved.includes(id) ? 'background:var(--sun)' : ''}">${icon('save')}</button>`;
const disclaimer = '<p class="mute small">General information written for this app. It has not been reviewed by a clinician and does not replace care from yours.</p>';
const dues = () => S.reminders.filter(r => L.isDue(r, today(), hhmm()));
const swc = (id, label, on, sub = '') => `<label class="sw"><span class="grow">${label}${sub ? `<br><span class="mute small">${sub}</span>` : ''}</span><input type="checkbox" role="switch" data-ch="${id}" ${on ? 'checked' : ''}></label>`;

/* ---------- screens ---------- */
const V = {};
V.setup = () => { ui.goal ??= 'cycle'; const t = today(); return fill(`<div class="bar">${A.logo(36)}<h1>Pipling</h1></div><h1>Let’s get you set up</h1><p class="mute" style="margin:8px 0 22px">Everything you enter stays on this phone. You can change it all later.</p>
  <form id="setup"><label class="f"><span>What should we call you?</span><input name="name" maxlength="40" autocomplete="given-name" placeholder="Optional"></label>
  <label class="f"><span>First day of your last period</span><input type="date" name="last" max="${t}" min="${L.addDays(t, -400)}"></label>
  <div class="duo"><label class="f"><span>Cycle, in days</span><input type="number" name="cycle" min="18" max="60" value="28" inputmode="numeric" required></label><label class="f"><span>Period, in days</span><input type="number" name="period" min="1" max="12" value="5" inputmode="numeric" required></label></div>
  <h2 style="margin-top:0">What brings you here?</h2>${goals('setupGoal')}<button class="btn">Get started</button></form>
  <p class="center"><button class="link" data-act="import">Restore from a backup</button></p>`); };

V.today = () => {
  const t = today(), p = L.predict(S, t), off = (L.weekday(t) - S.weekStart + 7) % 7, start = L.addDays(t, -off), n = dues().length, l = log(t);
  const strip = Array.from({ length: 7 }, (_, i) => { const d = L.addDays(start, i), ty = L.dayType(S, p, d, t); return `<button class="day ${ty || (hasLog(d) ? 'logged' : '')} ${d === t ? 'today' : ''}" ${d > t ? `data-act="peek" data-v="${d}"` : `data-go="/log/${d}"`} aria-label="${L.fmt(d, long)}${ty ? ', ' + ty : ''}"><small>${L.fmt(d, { weekday: 'narrow' })}</small>${+d.slice(8)}<span class="mark"></span></button>`; }).join('');
  let hero;
  if (isPreg()) {
    const g = preg(), w = L.clamp(g.weeks, 1, 42);
    hero = `${A.sliceDial(Array.from({ length: 42 }, (_, i) => i < w ? '#F59DB2' : '#F6E3E5'), w - 1, w, `Week ${w} of 42`)}<h1>${plural(g.weeks, 'week')}${g.days ? `, ${plural(g.days, 'day')}` : ''}<button class="ib" data-act="weekInfo" aria-label="How weeks are counted">${icon('info', 22)}</button></h1><p>${g.daysLeft > 0 ? `${plural(g.daysLeft, 'day')} until your due date` : g.daysLeft === 0 ? 'Your due date is today' : `${plural(-g.daysLeft, 'day')} past your due date`}</p>${g.weeks >= 42 ? '<div class="note alert">You are at or past 42 weeks. Please speak to your maternity team today if you have not already.</div>' : ''}<button class="btn" data-go="/week/${w}">See this week</button>`;
  } else if (p) {
    const len = Math.max(p.average, Math.min(p.cycleDay, 60)), cols = Array.from({ length: len }, (_, i) => ({ period: '#E8698B', predicted: '#FBD0DA', fertile: '#D9C9F0', ovulation: '#A585DA' }[L.dayType(S, p, L.addDays(p.last.start, i), t)] || '#F3E4E6'));
    const df = L.diffDays(t, p.fertileStart), dov = L.diffDays(t, p.ovulation);
    const head = p.onPeriod ? `Period day ${p.cycleDay}` : S.goal === 'conceive' && dov >= 0 ? (df > 0 ? `Fertile in ${plural(df, 'day')}` : dov === 0 ? 'Ovulation likely today' : 'Fertile days') : p.late ? `${plural(p.late, 'day')} late` : p.daysUntil === 0 ? 'Period due today' : `Period in ${plural(p.daysUntil, 'day')}`;
    const sub = p.late ? (S.goal === 'conceive' ? 'A pregnancy test could give you an answer.' : 'Cycles shift. If you could be pregnant, take a test.') : S.goal === 'conceive' && dov > 0 && df <= 0 ? `Ovulation estimated in ${plural(dov, 'day')}` : `Cycle day ${p.cycleDay} of about ${p.average}`;
    hero = `${A.sliceDial(cols, Math.min(p.cycleDay, len) - 1, 'cycle', `Cycle day ${p.cycleDay}`)}<h1>${head}</h1><p>${sub}</p><button class="btn" data-act="periodToday">${p.onPeriod ? 'Remove today from period' : icon('drop', 20) + 'Log period today'}</button>`;
  } else hero = `${A.picture('cycle', 220)}<h1>Nothing logged yet</h1><p>Log a period and your forecast will appear here.</p><button class="btn" data-act="periodToday">${icon('drop', 20)}Log period today</button><button class="btn alt" data-go="/calendar">Add an earlier period</button>`;
  return tab('today', `<header class="bar"><button class="ib" data-go="/me" aria-label="Settings and profile">${A.avatar(S.avatar, 44)}</button><h1>${S.name ? `Hello, ${esc(S.name)}` : 'Hello'}</h1><button class="ib solid" data-go="/calendar" aria-label="Calendar">${icon('cal')}</button><button class="ib solid" data-go="/inbox" aria-label="Reminders due: ${n}">${icon('bell')}${n ? '<span class="dot"></span>' : ''}</button></header>
  ${S.tipSeen ? '' : '<button class="coach" data-act="tip">See the whole month here</button>'}<div class="week">${strip}</div><section class="hero">${hero}</section>
  <div class="duo"><button class="stat" data-act="steps">${icon('step', 28)}<span><b>${l.steps.toLocaleString()}</b><span class="mute small">of ${S.stepGoal.toLocaleString()} steps</span></span></button><button class="stat" data-act="water" aria-label="Water: ${l.water} glasses">${icon('drop', 28)}<span><b>${l.water} ${l.water === 1 ? 'glass' : 'glasses'}</b><span class="mute small">of water</span></span></button></div>
  <h2>For today</h2><div class="scroll"><button class="tile plain" data-go="/log/${t}"><span class="ib" style="background:var(--leaf);color:#fff;margin-bottom:12px">${icon(hasLog(t) ? 'pen' : 'plus')}</span>${hasLog(t) ? 'Update how you feel' : 'How are you feeling?'}</button>${suited().map(a => tile(a)).join('')}</div>`);
};

V.calendar = () => {
  const t = today(), p = L.predict(S, t); ui.month ??= t.slice(0, 7); ui.sel ??= t;
  const first = ui.month + '-01', lead = (L.weekday(first) - S.weekStart + 7) % 7, [y, m] = ui.month.split('-').map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Array.from({ length: n }, (_, i) => { const d = L.addDays(first, i), ty = L.dayType(S, p, d, t); return `<button class="cell ${ty} ${d === ui.sel && !ui.edit ? 'sel' : ''} ${d === t ? 'now' : ''} ${hasLog(d) ? 'logged' : ''}" data-act="cell" data-v="${d}" ${ui.edit && d > t ? 'disabled' : ''} ${ui.edit ? `aria-pressed="${ty === 'period'}"` : ''} aria-label="${L.fmt(d, long)}${ty ? ', ' + ty : ''}">${i + 1}</button>`; }).join('');
  const s = ui.sel, ty = L.dayType(S, p, s, t), g = isPreg() && s >= S.preg.lmp ? preg(s) : null, l = log(s);
  const what = { period: 'Period day', predicted: 'Period expected', fertile: 'Estimated fertile day', ovulation: 'Estimated ovulation' }[ty] || '';
  return page(`${bar('Calendar', '/today', 'x', `<button class="link" data-act="now">Today</button>`)}
  <div class="card"><div class="bar"><button class="ib" data-act="month" data-v="-1" aria-label="Previous month">${icon('back')}</button><h1 class="center">${L.fmt(first, { month: 'long', year: 'numeric' })}</h1><button class="ib" data-act="month" data-v="1" aria-label="Next month">${icon('next')}</button></div>
  <div class="month">${Array.from({ length: 7 }, (_, i) => `<small>${L.fmt(L.addDays('2026-02-01', i + S.weekStart), { weekday: 'narrow' })}</small>`).join('')}${'<span></span>'.repeat(lead)}${cells}</div>
  <div class="legend"><span><i style="background:var(--coral)"></i>Period</span>${isPreg() ? '' : `<span><i style="border:2px dashed #B82C58"></i>Expected</span><span><i style="background:#E6DBF6"></i>Fertile</span><span><i style="background:#BCA2E6"></i>Ovulation</span>`}</div>
  <button class="btn ${ui.edit ? '' : 'alt'}" data-act="editDays">${ui.edit ? 'Done' : 'Edit period days'}</button>${ui.edit ? '<p class="mute small center" style="margin-top:8px">Tap each day you had a period.</p>' : ''}</div>
  ${ui.edit ? '' : `<div class="card"><b>${L.fmt(s, long)}</b>${what ? `<p>${what}</p>` : ''}${g ? `<p>${g.total === 280 ? 'Estimated due date' : `${plural(g.weeks, 'week')}, ${plural(g.days, 'day')} pregnant`}</p>` : ''}${hasLog(s) ? `<p class="mute">${esc([...l.moods, ...l.symptoms, l.flow && l.flow + ' flow', l.weight && kg(l.weight), l.note].filter(Boolean).join(' · ')) || 'Activity logged'}</p>` : '<p class="mute">Nothing logged</p>'}${s <= t ? `<button class="btn" style="margin-top:12px" data-go="/log/${s}">${hasLog(s) ? 'Edit this day' : 'Log this day'}</button>` : ''}</div>`}
  ${isPreg() ? '' : '<p class="mute small">Forecasts are estimates from your own dates. Do not use them as contraception.</p>'}`);
};

V.log = d => {
  if (!L.isDate(d) || d > today()) return V.today(); const l = log(d), chip = (k, v, t) => `<button class="chip" data-act="tog" data-k="${k}" data-d="${d}" data-v="${v}" aria-pressed="${k === 'flow' ? l.flow === v : l[k].includes(v)}">${t}</button>`;
  const w = l.weight ? (S.units === 'metric' ? l.weight : l.weight * 2.20462).toFixed(1) : '', urgent = isPreg() ? l.symptoms.filter(x => D.URGENT[x]) : [];
  return page(`${bar(d === today() ? 'How today feels' : L.fmt(d, long), '/today', 'x')}
  <h2>Mood</h2><div class="pick">${D.MOODS.map(([m, e]) => chip('moods', m, `${e} ${m}`)).join('')}</div>
  <h2>Body</h2><div class="pick">${D.SYMPTOMS[isPreg() ? 'pregnancy' : 'cycle'].map(x => chip('symptoms', x, x)).join('')}</div>${urgent.map(x => `<p class="note alert" role="alert" style="margin-top:12px">${D.URGENT[x]}</p>`).join('')}
  ${isPreg() ? '' : `<h2>Flow</h2><div class="pick">${['light', 'medium', 'heavy'].map(x => chip('flow', x, x[0].toUpperCase() + x.slice(1))).join('')}</div>`}
  <h2>Weight</h2><label class="f"><span class="mute small">In ${S.units === 'metric' ? 'kilograms' : 'pounds'}</span><input type="number" step="0.1" inputmode="decimal" data-ch="weight" data-d="${d}" value="${w}"></label>
  <h2>Note</h2><textarea data-ch="note" data-d="${d}" maxlength="2000" aria-label="Note" placeholder="Anything worth remembering">${esc(l.note)}</textarea>
  <button class="btn" style="margin-top:18px" data-act="logDone">Done</button>`);
};

V.learn = () => {
  const list = suited(), cats = ['For you', ...new Set(D.ARTICLES.map(a => a.topic)), 'Saved'], f = cats.includes(ui.filter) ? ui.filter : 'For you';
  const show = f === 'For you' ? list : f === 'Saved' ? D.ARTICLES.filter(a => S.saved.includes(a.id)) : D.ARTICLES.filter(a => a.topic === f), wk = f === 'Saved' ? S.saved.filter(x => /^week-\d+$/.test(x)).map(x => +x.slice(5)).filter(w => w >= 1 && w <= 42) : [];
  return tab('learn', `<div class="bar"><h1 style="font-size:28px">Learn</h1></div><div class="scroll" style="margin-bottom:12px">${cats.map(c => `<button class="chip" data-act="filter" data-v="${c}" aria-pressed="${c === f}">${c}</button>`).join('')}</div>
  ${isPreg() && f === 'For you' ? `<button class="tile wide leaf" data-go="/week/${L.clamp(preg().weeks, 1, 42)}"><span>Week by week</span><span class="mute small">See your baby grow through all 42</span>${A.thumb(L.clamp(preg().weeks, 5, 42))}</button>` : ''}
  ${wk.map(w => `<button class="tile wide leaf" data-go="/week/${w}"><span>Week ${w}</span><span class="mute small">Saved week</span>${A.thumb(w)}</button>`).join('')}${show.map(a => tile(a, true)).join('')}${show.length + wk.length ? '' : '<div class="card">Nothing saved yet. Tap the bookmark on any article or week to keep it here.</div>'}${disclaimer}`);
};
V.article = id => { const a = D.ARTICLES.find(x => x.id === id); if (!a) return V.learn(); if (!S.read.includes(id)) { S.read.push(id); keep(); }
  return page(`${bar(a.topic, '/learn', 'back', saveBtn(id))}${A.picture(a.art, 200)}<article class="prose"><h1>${a.title}</h1><p class="mute small">${a.mins} min read</p>${a.body.map(x => x.startsWith('## ') ? `<h2>${x.slice(3)}</h2>` : `<p>${x}</p>`).join('')}</article>${refs(a.refs === 'cycle' ? D.CYCLE_REFS : D.REFS)}${disclaimer}`); };

V.week = n => {
  const w = D.WEEKS[L.clamp(parseInt(n) || 1, 1, 42) - 1], im = S.units === 'imperial', len = w.cm ? (im ? `${(w.cm / 2.54).toFixed(1)} in` : `${w.cm} cm`) : '', wt = w.g ? (im ? (w.g < 454 ? `${(w.g / 28.35).toFixed(w.g < 28 ? 2 : 1)} oz` : `${(w.g / 453.6).toFixed(1)} lb`) : (w.g < 1000 ? `${w.g} g` : `${(w.g / 1000).toFixed(1)} kg`)) : 'Under 1 g';
  const px = w.cm / 52 * 300;
  return `<div class="stage"><svg viewBox="0 0 360 480" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Baby at week ${w.week}">${scenes(w.week)}</svg><button class="ib" data-go="/today" aria-label="Close">${icon('x')}</button><div class="scroll chips">${D.WEEKS.map(x => `<button class="chip" data-act="week" data-v="${x.week}" aria-pressed="${x.week === w.week}">Week ${x.week}</button>`).join('')}</div></div>
  <section class="sheet"><button class="grab" data-act="grab" aria-label="Expand or collapse"></button><div class="bar"><h1 class="grow" style="font-size:26px">Inside week ${w.week}</h1>${saveBtn('week-' + w.week)}</div>
  ${w.week === 42 ? `<p class="note alert">${w.tip}</p>` : ''}${w.size ? `<div class="size"><div class="card"><span class="mute small">Length${w.week < 20 ? ', head to bottom' : ', head to heel'}</span><b>${len}</b></div><div class="card"><span class="mute small">Weight</span><b>${wt}</b></div></div><div class="card"><b>About the size of ${w.size}</b><svg class="ruler" viewBox="0 0 320 44" role="img" aria-label="${len} on a scale up to 52 centimetres"><rect x="10" y="8" width="300" height="14" rx="7" fill="#FBE2E8"/><rect x="10" y="8" width="${Math.max(px, 5)}" height="14" rx="7" fill="#E8698B"/><path d="${Array.from({ length: 6 }, (_, i) => `M${10 + i * 57.7} 28v6`).join('')}" stroke="#675361" stroke-width="2"/></svg><span class="mute small">Marks are ${im ? 'about 4 in' : '10 cm'} apart</span></div>` : ''}
  <h2>Your ${w.week < 3 ? 'cycle' : 'baby'}</h2><p>${w.baby}</p><h2>You</h2><p>${w.body}</p>${w.week === 42 ? '' : `<h2>Worth knowing</h2><p>${w.tip}</p>`}<p class="mute small">Sizes are typical averages and healthy babies vary. Pictures are illustrations, not to scale, and early weeks are greatly enlarged.</p>${refs(D.REFS)}${disclaimer}</section>`;
};
const scenes = w => A.scene(w, 360, 480, 212, 232, 'w');

V.notes = () => tab('notes', `<div class="bar"><h1 style="font-size:28px">Private notes</h1></div><p class="note">Only you can see these. They are kept on this phone and never posted anywhere.</p>
  <div class="scroll">${D.TOPICS.map(([t, q], i) => `<button class="tile ${['coral', 'sun', 'leaf', 'plain'][i]}" data-act="write" data-v="${i}"><span>${t}</span><span class="small" style="font-weight:500;margin-top:8px">${q}</span></button>`).join('')}</div>
  <h2>Your entries</h2>${S.notes.length ? S.notes.map(n => `<div class="bubble"><div style="display:flex;align-items:center"><span class="mute small grow">${esc(n.topic)} · ${L.fmt(n.date)}</span><button class="ib" data-act="editNote" data-v="${n.id}" aria-label="Edit note">${icon('pen', 20)}</button><button class="ib" data-act="delNote" data-v="${n.id}" aria-label="Delete note">${icon('bin', 20)}</button></div>${esc(n.text)}</div>`).join('') : '<div class="card mute">Pick a prompt above and write the first one.</div>'}`);

const partnerMsg = () => {
  const p = S.partner, o = [`Hi${p.name ? ' ' + p.name : ''}, a little update from me.`], t = today(), l = log(t), q = L.predict(S, t);
  if (p.stage) { if (isPreg()) { const g = preg(), w = D.WEEKS[L.clamp(g.weeks, 1, 42) - 1]; o.push(`We are ${plural(g.weeks, 'week')} along${w.size ? `, and baby is about the size of ${w.size}` : ''}. The due date is ${L.fmt(g.due, full)}.`); } else if (q) o.push(q.onPeriod ? 'My period is here at the moment.' : q.late ? `My period is ${plural(q.late, 'day')} late.` : `My next period is expected around ${L.fmt(q.due)}.`); }
  if (p.mood && (l.moods.length || l.symptoms.length)) o.push(`Today: ${[...l.moods, ...l.symptoms].join(', ').toLowerCase()}.`);
  if (p.help) o.push(`One thing that would help: ${tipsNow()[+t.slice(8) % 3]}`);
  return o.join('\n\n');
};
const tipsNow = () => isPreg() ? D.PARTNER_TIPS.pregnancy[preg().trimester - 1] : D.PARTNER_TIPS[S.goal === 'conceive' ? 'conceive' : 'cycle'];
V.partner = () => tab('partner', `<div class="bar"><h1 style="font-size:28px">Your partner</h1></div><label class="f"><span>Their name</span><input data-ch="pname" maxlength="40" value="${esc(S.partner.name)}" placeholder="Optional"></label>
  <h2>Choose what to share</h2><div class="group">${swc('p.stage', isPreg() ? 'Week and due date' : 'Where I am in my cycle', S.partner.stage)}${swc('p.mood', 'Today’s mood and symptoms', S.partner.mood)}${swc('p.help', 'One way to help', S.partner.help)}</div>
  <h2>Your message</h2><div class="bubble" id="pmsg">${esc(partnerMsg())}</div><button class="btn" data-act="sharePartner">${icon('share', 20)}Send update</button><p class="mute small center" style="margin:10px 0">Nothing is sent until you choose who gets it.</p>
  <h2>Ideas for them</h2>${tipsNow().map(x => `<div class="card">${x}</div>`).join('')}`);

V.inbox = () => { const d = dues(); return page(`${bar('Due today', '/today', 'x')}${d.length ? `<div class="group">${d.map(r => `<div class="row"><span class="grow">${esc(r.label)}<br><span class="mute small">${r.time}</span></span><button class="ib" style="background:var(--mist);color:var(--leaf)" data-act="tick" data-v="${r.id}" aria-label="Mark ${esc(r.label)} done">${icon('check')}</button></div>`).join('')}</div>` : '<div class="card">All clear. Reminders show up here once their time has passed.</div>'}<button class="btn alt" data-go="/me/reminders">Manage reminders</button>`); };

V.me = sub => sub && V['me_' + sub] ? V['me_' + sub]() : page(`${bar('You', '/today', 'x')}<button class="profile" data-go="/me/edit"><span class="deco">${A.buildDial(100)}</span>${A.avatar(S.avatar, 72)}<span class="grow"><b>${esc(S.name) || 'Add your name'}</b>Edit profile</span><span class="ib solid">${icon('pen', 20)}</span></button>
  <h2>I’m here to</h2>${goals('goal')}
  <div class="group">${row('doc', 'Summary for my doctor', '/me/report')}</div><div class="group">${row('chart', 'Charts and history', '/me/charts')}${row('loop', isPreg() ? 'Pregnancy dates' : 'Cycle and fertility', '/me/cycle')}${row('slide', 'Preferences', '/me/prefs')}${row('lock', 'Passcode', '/me/code', S.pin ? 'On' : 'Off')}${row('bell', 'Reminders', '/me/reminders', S.reminders.length ? plural(S.reminders.length, 'reminder') : '')}</div>
  <div class="group">${row('save', 'Saved', '/me/saved')}${row('box', 'Backup and privacy', '/me/data')}</div>`);
V.me_saved = () => { ui.filter = 'Saved'; return V.learn(); };
V.me_edit = () => page(`${bar('Edit profile', '/me')}<form id="profile"><label class="f"><span>Name</span><input name="name" maxlength="40" value="${esc(S.name)}" autocomplete="given-name"></label><h2>Pick a face</h2><div class="goals">${A.FACE_NAMES.map((n, i) => `<button type="button" class="goal" data-act="face" data-v="${i}" aria-pressed="${S.avatar === i}">${A.avatar(i).replace('width="48"', 'width="56"')}${n}</button>`).join('')}</div><button class="btn">Save</button></form>`);
V.me_cycle = () => { const st = L.cycleStats(S), p = L.predict(S, today());
  return page(`${bar(isPreg() ? 'Pregnancy dates' : 'Cycle and fertility', '/me')}${isPreg() ? `<label class="f"><span>Estimated due date</span><input type="date" data-ch="due" value="${preg().due}"></label><p class="mute small" style="margin:-8px 0 16px">Been given a date from a scan? Enter it here and every week updates.</p><button class="btn alt" data-go="/grow/pick">Set by week instead</button><button class="btn bad" data-act="endPreg">Turn off pregnancy tracking</button>` : `
  ${p ? `<div class="group"><div class="row"><span class="grow">Next period</span>${L.fmt(p.next)}</div><div class="row"><span class="grow">Ovulation estimate</span>${L.fmt(p.ovulation)}</div><div class="row"><span class="grow">Fertile days</span>${L.fmt(p.fertileStart)} to ${L.fmt(p.fertileEnd)}</div></div>` : ''}
  <label class="f"><span>Usual cycle length</span><input type="number" inputmode="numeric" min="18" max="60" data-ch="cycleLen" value="${S.cycleLen}"></label>${st.measured ? `<p class="mute small" style="margin:-8px 0 16px">Forecasts currently use ${st.average} days, the average of your logged cycles.</p>` : ''}
  <label class="f"><span>Usual period length</span><input type="number" inputmode="numeric" min="1" max="12" data-ch="periodLen" value="${S.periodLen}"></label><button class="btn alt" data-go="/calendar">Edit period days</button><p class="mute small" style="margin-top:14px">Forecasts are estimates. Do not use them as contraception.</p>`}`); };
V.me_prefs = () => page(`${bar('Preferences', '/me')}<label class="f"><span>Units</span><select data-ch="units"><option value="metric" ${S.units === 'metric' ? 'selected' : ''}>Kilograms and centimetres</option><option value="imperial" ${S.units === 'imperial' ? 'selected' : ''}>Pounds and inches</option></select></label><label class="f"><span>Week starts on</span><select data-ch="weekStart"><option value="0" ${S.weekStart ? '' : 'selected'}>Sunday</option><option value="1" ${S.weekStart ? 'selected' : ''}>Monday</option></select></label><label class="f"><span>Daily step goal</span><input type="number" inputmode="numeric" min="500" max="60000" step="500" data-ch="stepGoal" value="${S.stepGoal}"></label>`);
V.me_reminders = () => page(`${bar('Reminders', '/me')}${S.reminders.length ? `<div class="group">${S.reminders.map(r => `<div class="sw"><button class="grow" style="text-align:left;font-weight:650" data-act="editRem" data-v="${r.id}">${esc(r.label)}<br><span class="mute small">${r.time} · ${r.repeat === 'once' ? L.fmt(r.date) : r.repeat === 'weekly' ? 'every ' + L.fmt(r.date, { weekday: 'long' }) : 'every day'}</span></button><input type="checkbox" role="switch" aria-label="${esc(r.label)}" data-ch="rem" data-v="${r.id}" ${r.on ? 'checked' : ''}></div>`).join('')}</div>` : '<div class="card mute">No reminders yet.</div>'}<button class="btn" data-act="editRem">${icon('plus', 20)}Add a reminder</button>
  ${S.reminders.some(r => r.on) ? '<button class="btn alt" data-act="ics">Add alerts to phone calendar</button>' : ''}<p class="note" style="margin-top:16px">Pipling lists what is due when you open it. For alerts while it is closed, add your reminders to your phone’s calendar. The label will be visible there, so keep it discreet if you share a calendar.</p>`);
V.me_data = () => page(`${bar('Backup and privacy', '/me')}<div class="card"><b>Where your data lives</b><p>Only in this app on this phone. There is no account, no tracking and no server.</p></div><div class="note">Clearing browser data or removing the app can erase everything. Save a backup now and then.</div><button class="btn" data-act="export">Save a backup</button><button class="btn alt" data-act="import">Restore a backup</button><p class="mute small" style="margin:10px 0 24px">Backup files are not encrypted. Keep them somewhere private.</p><button class="btn bad" data-act="wipe">Erase everything</button>`);

function bars(items, unit, max) {
  const m = Math.max(max || 0, ...items.map(i => i[1]), 1), n = items.length, w = 300 / n;
  return `<svg class="plot" viewBox="0 0 320 170" role="img" aria-label="${esc(items.map(i => `${i[0]}: ${i[1]} ${unit}`).join('; '))}"><path d="M10 140h300" stroke="#94808C"/>${items.map(([l, v], i) => { const h = v / m * 110, x = 10 + i * w + w / 2; return `<rect x="${x - Math.min(w * .32, 18)}" y="${140 - h}" width="${Math.min(w * .64, 36)}" height="${h}" rx="5" fill="#B82C58"/><text x="${x}" y="${134 - h}" text-anchor="middle">${v >= 10000 ? Math.round(v / 1000) + 'k' : v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v}</text><text x="${x}" y="158" text-anchor="middle">${esc(l)}</text>`; }).join('')}</svg>`;
}
function line(pts) {
  const v = pts.map(p => p[1]), lo = Math.min(...v) - 1, hi = Math.max(...v) + 1, X = i => 24 + i / Math.max(1, pts.length - 1) * 272, Y = n => 130 - (n - lo) / (hi - lo) * 100;
  return `<svg class="plot" viewBox="0 0 320 170" role="img" aria-label="${esc(pts.map(p => p[0] + ': ' + p[1]).join('; '))}"><path d="M10 140h300" stroke="#94808C"/><polyline points="${pts.map((p, i) => X(i) + ',' + Y(p[1])).join(' ')}" fill="none" stroke="#B82C58" stroke-width="3" stroke-linejoin="round"/>${pts.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p[1])}" r="4.5" fill="#B82C58" stroke="#fff" stroke-width="2"/>`).join('')}${[0, pts.length - 1].filter((x, i, a) => a.indexOf(x) === i).map(i => `<text x="${X(i)}" y="${Y(pts[i][1]) - 12}" text-anchor="${i ? 'end' : 'start'}">${pts[i][1]}</text><text x="${X(i)}" y="158" text-anchor="${i ? 'end' : 'start'}">${pts[i][0]}</text>`).join('')}</svg>`;
}
const tally = from => { const c = {}; for (const [d, l] of Object.entries(S.logs)) if (d >= from) for (const x of l.symptoms) if (x !== 'All good') c[x] = (c[x] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]); };
V.me_charts = () => {
  const st = L.cycleStats(S), t = today(), wk = Array.from({ length: 7 }, (_, i) => L.addDays(t, i - 6)), ws = Object.entries(S.logs).filter(([, l]) => l.weight).sort().slice(-12).map(([d, l]) => [L.fmt(d), +(S.units === 'metric' ? l.weight : l.weight * 2.20462).toFixed(1)]), sy = tally(L.addDays(t, -30)).slice(0, 5);
  const box = (t, c, e) => `<div class="card"><b>${t}</b>${c || `<p class="mute">${e}</p>`}</div>`;
  return page(`${bar('Charts and history', '/me')}${box('Cycle length, in days', st.cycles.length && bars(st.cycles.slice(-6).map(c => [L.fmt(c.start), c.length]), 'days'), 'Log two periods to see your first cycle.')}${box('Period length, in days', st.periods.length && bars(st.periods.slice(-6).map(c => [L.fmt(c.start), c.length]), 'days', 8), 'No periods logged yet.')}
  ${box(`Weight, in ${S.units === 'metric' ? 'kilograms' : 'pounds'}`, ws.length && line(ws), 'Add your weight in a daily log.')}${box('Steps, last 7 days', wk.some(d => log(d).steps) && bars(wk.map(d => [L.fmt(d, { weekday: 'short' }), log(d).steps]), 'steps'), 'Tap the steps tile on Today to add yours.')}
  ${box('Symptoms, last 30 days', sy.length && `<table>${sy.map(([n, c]) => `<tr><td>${esc(n)}</td><td>${plural(c, 'day')}</td></tr>`).join('')}</table>`, 'No symptoms logged yet.')}`);
};
function report() {
  const t = today(), from = L.addDays(t, -30 * ui.range), st = L.cycleStats(S), g = isPreg() ? preg() : null, ps = st.periods.filter(p => p.end >= from), ws = Object.entries(S.logs).filter(([d, l]) => d >= from && l.weight).sort(), r = [];
  r.push(['Name', S.name || 'Not given'], ['Covers', `${L.fmt(from, full)} to ${L.fmt(t, full)}`]);
  if (g) r.push(['Pregnancy', `${plural(g.weeks, 'week')}, ${plural(g.days, 'day')}`], ['Estimated due date', L.fmt(g.due, full)], ['First pregnancy', S.preg.first === null ? 'Not answered' : S.preg.first ? 'Yes' : 'No']);
  else r.push(['Average cycle', `${st.average} days${st.measured ? '' : ' (entered, not measured)'}`], ['Variation', st.spread ? `${st.spread} days` : 'Not enough data']);
  r.push(['Periods', ps.map(p => `${L.fmt(p.start)}, ${plural(p.length, 'day')}`).join('\n') || 'None logged'], ['Symptoms', tally(from).map(([n, c]) => `${n}: ${plural(c, 'day')}`).join('\n') || 'None logged']);
  if (ws.length) r.push(['Weight', `${kg(ws[0][1].weight)} (${L.fmt(ws[0][0])}) to ${kg(ws.at(-1)[1].weight)} (${L.fmt(ws.at(-1)[0])})`]);
  const q = S.notes.filter(n => n.topic === D.TOPICS[2][0] && n.date >= from); if (q.length) r.push(['My questions', q.map(n => n.text).join('\n')]);
  return r;
}
V.me_report = () => page(`${bar('Summary for my doctor', '/me')}<div class="pick" style="margin-bottom:14px">${[1, 3, 6].map(n => `<button class="chip" data-act="range" data-v="${n}" aria-pressed="${ui.range === n}">${plural(n, 'month')}</button>`).join('')}</div><div class="card" id="report"><h2 style="margin-top:0">Health summary</h2><table>${report().map(([a, b]) => `<tr><th>${a}</th><td style="white-space:pre-line;overflow-wrap:anywhere">${esc(b)}</td></tr>`).join('')}</table><p class="mute small" style="margin-top:12px">Self-reported in Pipling.</p></div><button class="btn" data-act="shareReport">${icon('share', 20)}Share summary</button><button class="btn alt" data-act="print">Print or save as PDF</button>`);

/* passcode */
const padUI = (title, sub) => `<div class="center"><h1>${title}</h1><p class="mute" style="margin-top:8px">${sub}</p></div><div class="pinrow" role="img" aria-label="${pinBuf.length} of 4 digits entered">${[0, 1, 2, 3].map(i => `<i class="${i < pinBuf.length ? 'on' : ''}"></i>`).join('')}</div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="pin" data-v="${n}">${n}</button>`).join('')}<span></span><button data-act="pin" data-v="0">0</button><button data-act="pin" data-v="del" aria-label="Delete digit">⌫</button></div>`;
const lockScreen = () => fill(`<div class="center" style="margin:8vh auto 18px">${A.logo(64)}</div>${padUI('Welcome back', Date.now() < blockedUntil ? 'Too many tries. Wait 30 seconds.' : fails ? 'That code did not match. Try again.' : 'Enter your passcode')}<p class="center" style="margin-top:20px"><button class="link" data-act="forgot">Forgot it?</button></p>`);
V.me_code = () => S.pin && !ui.newPin ? page(`${bar('Passcode', '/me')}<div class="card">Your passcode is on. Pipling asks for it on opening and after a minute away.</div><button class="btn" data-act="changePin">Change passcode</button><button class="btn bad" data-act="pinOff">Turn off passcode</button>`) : page(`${bar('Passcode', '/me')}${padUI(pinFirst ? 'Enter it once more' : 'Choose 4 digits', ui.pinMsg || 'This keeps casual eyes out. There is no way to recover a forgotten code.')}`);

/* pregnancy start-up flow */
V.grow = step => { const s = L.suggestedWeek(S, today());
  if (step === 'week' && s) return fill(`${bar('', '/grow/welcome')}${A.picture(s.week)}<h1 class="center">By your dates, this is week ${s.week}</h1><p class="mute center" style="margin-top:10px">We count full weeks from the first day of your last period, ${L.fmt(s.lmp, { day: 'numeric', month: 'long' })}. Midwives and doctors count the same way.</p><div class="foot"><button class="btn" data-act="startPreg" data-v="${s.lmp}">Start with week ${s.week}</button><button class="btn alt" data-go="/grow/pick">Choose a different week</button></div>`);
  if (step === 'pick' || step === 'week') return fill(`${bar('', isPreg() ? '/me/cycle' : s ? '/grow/week' : '/grow/welcome')}<h1 class="center">Which week are you in?</h1><p class="mute center" style="margin-top:8px">Pick the number of full weeks. You can correct it after a scan.</p><div class="wheelbox"><div class="wheel" id="wheel"><button data-act="spin" data-v="0">Scroll</button>${D.WEEKS.map(w => `<button data-act="spin" data-v="${w.week}">${w.week}</button>`).join('')}</div></div><div class="foot"><button class="btn" id="pickgo" data-act="pickPreg" disabled>Choose a week to continue</button></div>`);
  if (!isPreg() && step !== 'welcome') return V.grow('welcome');
  if (step === 'intro') return fill(`<div style="height:6vh"></div>${A.picture(12)}<h1 class="center">A few quick questions</h1><p class="mute center" style="margin-top:10px">Three short answers help us put the most useful reading first. They stay on this phone.</p><div class="foot"><button class="btn" data-go="/grow/stress">Ask away</button><button class="btn alt" data-act="finishPreg">Not now</button></div>`);
  if (step === 'stress' || step === 'diet') { const a = step === 'stress'; return page(`<div class="bar"><button class="ib solid" data-go="/grow/${a ? 'intro' : 'stress'}" aria-label="Back">${icon('back')}</button><div class="prog" role="img" aria-label="Question ${a ? 1 : 2} of 2"><i class="on"></i><i class="${a ? '' : 'on'}"></i></div><button class="link" data-go="/grow/${a ? 'diet' : 'build'}">Skip</button></div><h1 style="margin:20px 0">${a ? 'Lately, how often does stress get to you?' : 'How do you usually eat?'}</h1>${(a ? D.STRESS : D.DIETS).map(x => `<button class="opt" data-act="answer" data-k="${step}" data-v="${x}" aria-pressed="${S.preg[step] === x}">${x}</button>`).join('')}`); }
  if (step === 'build') return fill(`<div id="build">${A.buildDial(0)}</div><h1 class="center" id="pct">0%</h1><p class="center mute" style="margin-top:8px">Sorting your reading list</p>`);
  if (step === 'plan') return fill(`<h1 style="margin-top:28px">Here’s what you’ll find inside</h1><ul class="plan">${[[22, 'sun', 'A picture of growth for every week'], ['check', 'leaf', 'What to enjoy, limit and leave out'], ['bowl', 'coral', S.preg.diet === D.DIETS[2] ? 'Food ideas, including eating plant-based' : 'Food ideas that suit how you eat'], ['mat', 'sun', 'Ways to keep moving comfortably'], ['moon', 'leaf', 'Short exercises for calmer days'], ['heart', 'coral', S.preg.first === false ? 'Reading for a pregnancy that isn’t your first' : 'Friendly help for first-timers']].map(([w, c, t]) => `<li><span class="${c}" style="border-radius:14px;height:50px">${A.thumb(w)}</span>${t}</li>`).join('')}</ul><div class="foot"><button class="btn" data-act="finishPreg">Take me home</button></div>`);
  return fill(`${bar('', '/me', 'x')}${A.picture(24, 300)}<h1 class="center">A new season begins</h1><p class="mute center" style="margin-top:10px">Follow your baby’s growth and your own changes, one gentle week at a time.</p><div class="foot"><button class="btn" data-go="/grow/week">Continue</button></div>`);
};
function runBuild() {
  let n = 0, asked = false; clearInterval(buildTimer);
  buildTimer = setInterval(() => {
    if (!$('#build')) return clearInterval(buildTimer);
    if (dlg.open) return;
    if (n >= 40 && !asked) { asked = true; const set = v => { S.preg.first = v; keep(); }; return ask('Have you been pregnant before?', '', [['No, this is my first', () => set(true)], ['Yes, I have', () => set(false)], ['Rather not say', () => set(null)]]); }
    n = Math.min(100, n + 2); $('#build').innerHTML = A.buildDial(n); $('#pct').textContent = n + '%';
    if (n === 100) { clearInterval(buildTimer); setTimeout(() => $('#build') && go('/grow/plan', true), 500); }
  }, 50);
}
function setupWheel() {
  const w = $('#wheel'); if (!w) return; const start = isPreg() ? L.clamp(preg().weeks, 1, 42) : 0;
  const upd = () => { if (!w.isConnected) return; const i = L.clamp(Math.round(w.scrollTop / 64), 0, 42); ui.pick = i; [...w.children].forEach((b, k) => b.classList.toggle('on', k === i)); const g = $('#pickgo'); g.disabled = !i; g.textContent = i ? `Start with week ${i}` : 'Choose a week to continue'; };
  w.addEventListener('scroll', upd, { passive: true }); w.scrollTop = start * 64; upd();
}

/* ---------- actions ---------- */
const field = (n, l, a) => `<label class="f"><span>${l}</span><input name="${n}" ${a}></label>`;
function noteDialog(topic, prompt, note) { ask(esc(topic), `<label class="f"><span>${esc(prompt)}</span><textarea id="nt" maxlength="4000">${esc(note?.text)}</textarea></label>`, [['Save', () => { const t = $('#nt').value.trim(); if (!t) { toast('Write something first'); return false; } if (note) note.text = t; else S.notes.unshift({ id: DB.newId(), topic, text: t, date: today() }); keep(); render(); }], ['Cancel']]); $('#nt').focus(); }
const act = {
  goal: v => { if (v === S.goal) return; if (v === 'pregnancy') return go('/grow/welcome'); if (S.goal === 'pregnancy') return act.endPreg(v); S.goal = v; keep(); render(); toast('Goal updated'); },
  setupGoal: v => { ui.goal = v; document.querySelectorAll('.goal').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); },
  endPreg: v => ask('Turn off pregnancy tracking?', '<p>Your logs and notes stay here. Whatever the reason, take the time you need. If you have lost a pregnancy, your doctor or midwife can point you to support.</p>', [['Turn it off', () => { S.goal = v === 'conceive' ? v : 'cycle'; S.preg = { lmp: null, first: null, stress: '', diet: '' }; keep(); go('/me'); }], ['Keep it on']]),
  startPreg: v => { const was = isPreg(); S.preg.lmp = v; S.goal = 'pregnancy'; keep(); was ? (go('/me/cycle', true), toast('Dates updated')) : go('/grow/intro', true); },
  pickPreg: () => ui.pick && act.startPreg(L.addDays(today(), -7 * ui.pick)),
  spin: v => $('#wheel').scrollTo({ top: v * 64, behavior: 'smooth' }),
  answer: (v, b) => { S.preg[b.dataset.k] = v; keep(); go(b.dataset.k === 'stress' ? '/grow/diet' : '/grow/build'); },
  finishPreg: () => go('/today', true),
  weekInfo: () => ask('How weeks are counted', `<p>Day one is the first day of your last period, usually about two weeks before conception. Your due date is 280 days later: ${L.fmt(preg().due, full)}.</p>`, [['Got it'], ['Change my dates', () => go('/me/cycle')]]),
  tip: () => { S.tipSeen = true; keep(); render(); },
  peek: v => { ui.sel = v; ui.month = v.slice(0, 7); go('/calendar'); },
  periodToday: () => { const t = today(), on = S.periodDays.includes(t); S.periodDays = on ? S.periodDays.filter(d => d !== t) : [...S.periodDays, t].sort(); keep(); render(); toast(on ? 'Removed' : 'Period logged for today'); },
  steps: () => { ask('Steps today', `${field('st', 'Copy the number from your phone’s health app', `id="st" type="number" inputmode="numeric" min="0" max="200000" value="${log(today()).steps || ''}"`)}`, [['Save', () => { setLog(today(), { steps: L.clamp(Math.round(+$('#st').value || 0), 0, 200000) }); render(); }], ['Cancel']]); },
  water: () => ask('Water today', field('wa', 'Glasses so far', `id="wa" type="number" inputmode="numeric" min="0" max="30" value="${log(today()).water}"`), [['Add one glass', () => { setLog(today(), { water: L.clamp(log(today()).water + 1, 0, 30) }); render(); }], ['Save this number', () => { setLog(today(), { water: L.clamp(Math.round(+$('#wa').value || 0), 0, 30) }); render(); }], ['Cancel']]),
  month: v => { const d = new Date(Date.UTC(+ui.month.slice(0, 4), +ui.month.slice(5) - 1 + +v, 1)); ui.month = d.toISOString().slice(0, 7); render(); },
  now: () => { ui.month = today().slice(0, 7); ui.sel = today(); render(); },
  editDays: () => { ui.edit = !ui.edit; render(); },
  cell: v => { if (ui.edit) { S.periodDays = S.periodDays.includes(v) ? S.periodDays.filter(d => d !== v) : [...S.periodDays, v].sort(); keep(); } else ui.sel = v; render(); },
  tog: (v, b) => { const { k, d } = b.dataset, l = log(d); if (k === 'flow') { const f = l.flow === v ? '' : v; setLog(d, { flow: f }); if (f && !S.periodDays.includes(d)) { S.periodDays = [...S.periodDays, d].sort(); keep(); toast('Also marked as a period day'); } } else { const x = l[k], good = 'All good'; setLog(d, { [k]: x.includes(v) ? x.filter(y => y !== v) : v === good ? [good] : [...x.filter(y => y !== good), v] }); } render(); },
  logDone: () => { toast('Saved'); go('/today'); },
  filter: v => { ui.filter = v; path() === '/learn' ? render() : go('/learn'); },
  save: v => { const on = S.saved.includes(v); S.saved = on ? S.saved.filter(x => x !== v) : [...S.saved, v]; keep(); render(); toast(on ? 'Removed from Saved' : 'Saved'); },
  week: v => go('/week/' + v, true),
  grab: () => scrollTo({ top: scrollY > 80 ? 0 : innerHeight * .56, behavior: 'smooth' }),
  write: v => noteDialog(...D.TOPICS[v]),
  editNote: v => { const n = S.notes.find(x => x.id === v); noteDialog(n.topic, 'Edit your note', n); },
  delNote: v => ask('Delete this note?', '<p>This cannot be undone.</p>', [['Delete', () => { S.notes = S.notes.filter(n => n.id !== v); keep(); render(); }, 'bad'], ['Keep it', null, 'alt']]),
  sharePartner: () => shareText('An update from me', partnerMsg()),
  tick: v => { S.reminders.find(r => r.id === v).done = today(); keep(); render(); },
  face: v => { S.avatar = +v; keep(); document.querySelectorAll('[data-act=face]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); },
  range: v => { ui.range = +v; render(); }, print: () => print(),
  shareReport: () => shareText('Health summary', report().map(([a, b]) => `${a}: ${b}`).join('\n')),
  editRem: v => { const r = S.reminders.find(x => x.id === v) || { label: '', time: '09:00', repeat: 'daily', date: today(), on: true, done: '' };
    ask(v ? 'Edit reminder' : 'New reminder', `${field('rl', 'What for?', `id="rl" maxlength="80" list="ideas" value="${esc(r.label)}"`)}<datalist id="ideas"><option>Take vitamins</option><option>Log how I feel</option><option>Appointment</option><option>Drink water</option></datalist>${field('rt', 'Time', `id="rt" type="time" value="${r.time}"`)}<label class="f"><span>Repeat</span><select id="rr">${[['daily', 'Every day'], ['weekly', 'Every week'], ['once', 'Just once']].map(([a, b]) => `<option value="${a}" ${r.repeat === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>${field('rd', 'Date, or first day', `id="rd" type="date" value="${r.date}"`)}`,
      [['Save', () => { const label = $('#rl').value.trim(), time = $('#rt').value, date = $('#rd').value; if (!label || !time || !L.isDate(date)) { toast('Add a name, time and date'); return false; } Object.assign(r, { label, time, date, repeat: $('#rr').value, done: '' }); if (!r.id) { r.id = DB.newId(); S.reminders.push(r); } keep(); render(); }], ...(v ? [['Delete', () => { S.reminders = S.reminders.filter(x => x.id !== v); keep(); render(); }, 'bad']] : []), ['Cancel', null, 'alt']]); },
  ics: () => deliver('pipling-reminders.ics', 'text/calendar', L.toICS(S.reminders.filter(r => r.on), today()), 'Pipling reminders'),
  export: () => deliver(`pipling-backup-${today()}.json`, 'application/json', JSON.stringify({ ...S, pin: null }, null, 1), 'Pipling backup'),
  import: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.id = 'imp'; i.hidden = true; $('#imp')?.remove(); document.body.append(i); i.onchange = async () => { try { const raw = JSON.parse(await i.files[0].text()); if (raw?.v !== 1 || !raw.logs) throw 0; const n = DB.normalise(raw); ask('Restore this backup?', `<p>It has ${plural(Object.keys(n.logs).length, 'logged day')} and ${plural(n.notes.length, 'note')}. It replaces what is in the app now.</p>`, [['Restore', () => { S = { ...n, setup: true, pin: S.pin }; keep(); go('/today', true); toast('Backup restored'); }], ['Cancel']]); } catch { toast('That file is not a Pipling backup'); } i.remove(); }; i.click(); },
  wipe: () => ask('Erase everything?', '<p>All logs, notes and settings on this phone will be deleted. Without a backup, they cannot be recovered.</p>', [['Erase everything', () => { DB.wipe(); S = DB.normalise({}); locked = false; fails = 0; pinBuf = pinFirst = ''; ui = { month: null, sel: null, edit: false, pick: 0, filter: 'For you', range: 3 }; go('/today', true); render(); }, 'bad'], ['Keep my data', null, 'alt']]),
  forgot: () => ask('Forgotten passcode', '<p>For your privacy there is no reset. You can erase the app and start again, then restore a backup if you saved one.</p>', [['Erase and start again', () => { setTimeout(act.wipe); }, 'bad'], ['Go back', null, 'alt']]),
  changePin: () => { ui.newPin = true; ui.pinMsg = ''; pinBuf = pinFirst = ''; render(); },
  pinOff: () => ask('Turn off passcode?', '<p>Anyone who opens this phone will be able to open Pipling and read what is in it.</p>', [['Turn it off', () => { S.pin = null; keep(); render(); }, 'bad'], ['Keep it on', null, 'alt']]),
  pin: async v => {
    if (act.busy || Date.now() < blockedUntil) return; if (v === 'del') { pinBuf = pinBuf.slice(0, -1); return render(); }
    if (pinBuf.length < 4) pinBuf += v; render(); if (pinBuf.length < 4) return;
    act.busy = true; const code = pinBuf;
    try {
      if (locked) { if (await DB.checkPin(code, S.pin)) { locked = false; fails = 0; } else if (++fails % 5 === 0) { blockedUntil = Date.now() + 3e4; setTimeout(() => locked && render(), 30100); } }
      else if (!pinFirst) { pinFirst = code; ui.pinMsg = 'Same four digits again.'; }
      else if (pinFirst === code) { S.pin = await DB.makePin(code); keep(); ui.newPin = false; ui.pinMsg = ''; pinFirst = ''; toast('Passcode is on'); }
      else { pinFirst = ''; ui.pinMsg = 'Those did not match. Start again.'; }
    } finally { pinBuf = ''; act.busy = false; render(); }
  },
};
const change = {
  weight: (v, el) => { const n = parseFloat(v), k = S.units === 'metric' ? n : n / 2.20462; if (v !== '' && !(k >= 20 && k <= 350)) { toast('That weight looks off. Please check it.'); return; } setLog(el.dataset.d, { weight: v === '' ? null : k }); },
  note: (v, el) => setLog(el.dataset.d, { note: v.slice(0, 2000) }),
  pname: v => { S.partner.name = v.trim().slice(0, 40); keep(); $('#pmsg').textContent = partnerMsg(); },
  due: v => { if (!L.isDate(v)) return; const lmp = L.addDays(v, -280), w = L.pregnancy(lmp, today()).weeks; if (w < 1 || w > 42) { toast('That date does not fit a pregnancy of 1 to 42 weeks'); return render(); } S.preg.lmp = lmp; keep(); toast(`Updated to week ${w}`); },
  units: v => { S.units = v; keep(); }, weekStart: v => { S.weekStart = +v; keep(); },
  stepGoal: v => { S.stepGoal = L.clamp(Math.round(+v) || 7000, 500, 60000); keep(); render(); },
  cycleLen: v => { S.cycleLen = L.clamp(Math.round(+v) || 28, 18, 60); keep(); render(); }, periodLen: v => { S.periodLen = L.clamp(Math.round(+v) || 5, 1, 12); keep(); render(); },
  rem: (_, el) => { S.reminders.find(r => r.id === el.dataset.v).on = el.checked; keep(); render(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go],[data-act]'); if (!b || b.disabled) return;
  if (b.dataset.go) return go(b.dataset.go); act[b.dataset.act]?.(b.dataset.v, b);
});
document.addEventListener('change', e => { const k = e.target.dataset?.ch; if (!k) return; if (k.startsWith('p.')) { S.partner[k.slice(2)] = e.target.checked; keep(); $('#pmsg').textContent = partnerMsg(); return; } change[k]?.(e.target.value, e.target); });
// Notes save as you type, so closing the app mid-sentence loses nothing.
document.addEventListener('input', e => { if (e.target.dataset?.ch === 'note') change.note(e.target.value, e.target); });
document.addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target);
  if (e.target.id === 'profile') { S.name = f.get('name').trim(); keep(); go('/me'); toast('Profile saved'); }
  if (e.target.id === 'setup') { const t = today(), last = f.get('last'); S.name = f.get('name').trim(); S.cycleLen = +f.get('cycle'); S.periodLen = +f.get('period'); S.setup = true; if (L.isDate(last) && last <= t) S.periodDays = Array.from({ length: S.periodLen }, (_, i) => L.addDays(last, i)).filter(d => d <= t); if (ui.goal !== 'pregnancy') S.goal = ui.goal; keep(); navigator.storage?.persist?.(); ui.goal === 'pregnancy' ? go('/grow/welcome', true) : (go('/today', true), render()); } });

/* ---------- render ---------- */
let lastPath = '';
function render() {
  const p = path(), [, name, arg] = p.split('/'), same = p === lastPath, y = scrollY, xs = same ? [...document.querySelectorAll('.scroll')].map(s => s.scrollLeft) : [];
  const key = same && document.activeElement?.dataset?.act ? [document.activeElement.dataset.act, document.activeElement.dataset.v] : null;
  if (!same) { ui.edit = false; if (!['learn', 'article', 'week'].includes(name)) ui.filter = 'For you'; if (name !== 'me' || arg !== 'code') { ui.newPin = false; ui.pinMsg = ''; pinFirst = ''; if (!locked) pinBuf = ''; } if (dlg.open) dlg.close(); }
  app.innerHTML = locked ? lockScreen() : !S.setup ? V.setup() : (V[name] && !name.includes('_') && name !== 'setup' ? V[name](arg) : V.today());
  lastPath = p;
  document.querySelectorAll('.scroll').forEach((s, i) => { if (xs[i]) s.scrollLeft = xs[i]; });
  const on = $('.scroll > .chip[aria-pressed=true]'); if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.clientWidth / 2 + on.offsetWidth / 2;
  scrollTo(0, same ? y : 0);
  if (key) [...document.querySelectorAll(`[data-act="${key[0]}"]`)].find(b => (b.dataset.v ?? undefined) === key[1])?.focus({ preventScroll: true });
  if (!locked && S.setup) { setupWheel(); if (p === '/grow/build') runBuild(); }
}
addEventListener('hashchange', render);
let day = today();
document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = Date.now(); return; } if (S.pin && !locked && Date.now() - hiddenAt > 6e4) { locked = true; pinBuf = ''; if (dlg.open) dlg.close(); render(); } else if (day !== today()) { day = today(); ui.month = ui.sel = null; render(); } });
addEventListener('storage', e => { if (e.key === 'pipling.v1') { S = DB.load(); render(); } });
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
