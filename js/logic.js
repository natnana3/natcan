// Pure date and prediction logic. Dates are 'YYYY-MM-DD' strings, compared in UTC so
// daylight-saving changes never shift a day.
const DAY = 864e5;
export const pad = n => String(n).padStart(2, '0');
export const isoLocal = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ms = s => Date.parse(s + 'T00:00:00Z');
export const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(ms(s)) && new Date(ms(s)).toISOString().slice(0, 10) === s;
export const addDays = (s, n) => new Date(ms(s) + n * DAY).toISOString().slice(0, 10);
export const diffDays = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
export const weekday = s => new Date(ms(s)).getUTCDay();
export const fmt = (s, o = { day: 'numeric', month: 'short' }) => new Date(ms(s)).toLocaleDateString(undefined, { ...o, timeZone: 'UTC' });
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

/** Group logged period days into periods. A single unlogged day inside a period is bridged. */
export function periodsFrom(days) {
  const out = [];
  for (const d of [...new Set(days)].sort()) {
    const last = out.at(-1);
    if (last && diffDays(last.end, d) <= 2) last.end = d;
    else out.push({ start: d, end: d });
  }
  return out.map(p => ({ ...p, length: diffDays(p.start, p.end) + 1 }));
}

export function cycleStats(state) {
  const periods = periodsFrom(state.periodDays);
  const cycles = periods.slice(1).map((p, i) => ({ start: periods[i].start, length: diffDays(periods[i].start, p.start) }));
  const usable = cycles.filter(c => c.length >= 18 && c.length <= 60).slice(-6).map(c => c.length);
  const average = usable.length ? Math.round(usable.reduce((a, b) => a + b, 0) / usable.length) : state.cycleLen;
  return { periods, cycles, average, measured: usable.length > 0, spread: usable.length > 1 ? Math.max(...usable) - Math.min(...usable) : 0 };
}

export function predict(state, today) {
  const st = cycleStats(state);
  const last = st.periods.filter(p => p.start <= today).at(-1);
  if (!last) return null;
  const cycleDay = diffDays(last.start, today) + 1;
  const due = addDays(last.start, st.average);
  const late = Math.max(0, diffDays(due, today));
  const next = late ? today : due;            // when late, project onward from today
  const ovulation = addDays(due, -14);
  return {
    ...st, last, cycleDay, due, late, next, ovulation,
    fertileStart: addDays(ovulation, -5), fertileEnd: ovulation,
    onPeriod: state.periodDays.includes(today), daysUntil: diffDays(today, due),
  };
}

/** Classify a calendar day: period | predicted | ovulation | fertile | '' */
export function dayType(state, p, date, today) {
  if (state.periodDays.includes(date)) return 'period';
  if (!p) return '';
  const starts = p.periods.map(x => x.start);
  const known = starts.length;
  if (state.goal !== 'pregnancy') {
    starts.push(p.due);
    if (date >= p.last.start) {
      for (let k = 0; k < 13; k++) {
        const s = addDays(p.next, k * p.average);
        const n = diffDays(s, date);
        if (n >= 0 && n < state.periodLen && date >= today) return 'predicted';
        if (k > 0) starts.push(s);
      }
    }
  }
  for (let i = 1; i < starts.length; i++) {
    if (i < known && diffDays(starts[i - 1], starts[i]) > 60) continue;
    const n = diffDays(addDays(starts[i], -14), date);
    if (n === 0) return 'ovulation';
    if (n < 0 && n >= -5) return 'fertile';
  }
  return '';
}

export function pregnancy(lmp, today) {
  const total = diffDays(lmp, today);
  const weeks = Math.floor(total / 7);
  const due = addDays(lmp, 280);
  return { total, weeks, days: total - weeks * 7, due, daysLeft: diffDays(today, due), trimester: weeks < 13 ? 1 : weeks < 28 ? 2 : 3 };
}
/** Week suggested by the last logged period, or null when it is missing or not plausible. */
export function suggestedWeek(state, today) {
  const last = periodsFrom(state.periodDays).filter(p => p.start <= today).at(-1);
  if (!last) return null;
  const w = pregnancy(last.start, today).weeks;
  return w >= 1 && w <= 42 ? { week: w, lmp: last.start } : null;
}

const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
export function toICS(reminders, today, stamp = new Date()) {
  const dt = stamp.toISOString().replace(/[-:]|\.\d+/g, '');
  const ev = reminders.flatMap(r => {
    const start = r.repeat === 'once' ? r.date : today;
    if (!isDate(start)) return [];
    const t = `${start.replace(/-/g, '')}T${r.time.replace(':', '')}00`;
    return ['BEGIN:VEVENT', `UID:${r.id}@pipling.app`, `DTSTAMP:${dt}`, `DTSTART:${t}`, 'DURATION:PT10M', `SUMMARY:${icsText(r.label)}`,
      ...(r.repeat === 'once' ? [] : [`RRULE:FREQ=${r.repeat === 'weekly' ? 'WEEKLY' : 'DAILY'}`]),
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(r.label)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pipling//EN', ...ev, 'END:VCALENDAR', ''].join('\r\n');
}
/** Is this reminder due (its time has passed) today and not ticked off? */
export function isDue(r, today, hhmm) {
  if (!r.on || r.done === today || r.time > hhmm) return false;
  if (r.repeat === 'once') return r.date === today;
  if (r.repeat === 'weekly') return isDate(r.date) ? weekday(r.date) === weekday(today) : true;
  return true;
}
