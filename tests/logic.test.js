import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../js/logic.js'; import { normalise } from '../js/store.js'; import { WEEKS, ARTICLES } from '../js/data.js';
const run = (s, n) => Array.from({ length: n }, (_, i) => L.addDays(s, i));
const S = x => normalise({ setup: true, ...x });
test('dates survive month ends, leap years and clock changes', () => {
  assert.equal(L.addDays('2028-02-28', 1), '2028-02-29'); assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.diffDays('2026-03-01', '2026-04-01'), 31); assert.ok(!L.isDate('2026-02-30'));
});
test('period days group and bridge one gap', () => {
  const p = L.periodsFrom(['2026-01-01', '2026-01-02', '2026-01-04', '2026-01-30']);
  assert.deepEqual(p.map(x => x.length), [4, 1]);
});
test('prediction, fertile window and lateness', () => {
  const s = S({ periodDays: [...run('2026-01-01', 5), ...run('2026-01-31', 5)] });
  const p = L.predict(s, '2026-02-10');
  assert.equal(p.average, 30); assert.equal(p.due, '2026-03-02'); assert.equal(p.ovulation, '2026-02-16'); assert.equal(p.cycleDay, 11);
  assert.equal(L.dayType(s, p, '2026-02-16', '2026-02-10'), 'ovulation'); assert.equal(L.dayType(s, p, '2026-02-11', '2026-02-10'), 'fertile');
  assert.equal(L.dayType(s, p, '2026-02-10', '2026-02-10'), ''); assert.equal(L.dayType(s, p, '2026-03-02', '2026-02-10'), 'predicted');
  assert.equal(L.dayType(s, p, '2026-04-01', '2026-02-10'), 'predicted');
  assert.equal(L.predict(s, '2026-03-05').late, 3); assert.equal(L.predict(S({}), '2026-03-05'), null);
});
test('pregnancy weeks', () => {
  const g = L.pregnancy('2026-01-01', '2026-01-25');
  assert.equal(g.weeks, 3); assert.equal(g.days, 3); assert.equal(g.due, '2026-10-08');
  assert.equal(L.pregnancy('2026-01-01', '2026-04-02').trimester, 2);
  assert.equal(L.suggestedWeek(S({ periodDays: ['2025-01-01'] }), '2026-01-25'), null);
  assert.equal(L.suggestedWeek(S({ periodDays: ['2026-01-01'] }), '2026-01-25').week, 3);
});
test('damaged or hostile backups become safe data', () => {
  const s = normalise({ goal: 'pregnancy', cycleLen: 'x', periodDays: ['<b>', '2026-01-01'], logs: { bad: {}, '2026-01-01': { steps: -4, weight: '<img>' } }, reminders: [{ id: '"><x', time: '99:00' }, { id: '"><x', time: '09:00' }], preg: null });
  assert.equal(s.goal, 'cycle'); assert.equal(s.cycleLen, 28); assert.deepEqual(s.periodDays, ['2026-01-01']);
  assert.equal(s.logs['2026-01-01'].steps, 0); assert.equal(s.logs['2026-01-01'].weight, null); assert.equal(s.reminders.length, 1); assert.match(s.reminders[0].id, /^[\w-]+$/);
  assert.doesNotThrow(() => normalise(null));
});
test('calendar export and due reminders', () => {
  const r = { id: 'a', label: 'Vitamins, iron', time: '09:00', repeat: 'daily', date: '2026-01-01', on: true, done: '' };
  const ics = L.toICS([r, { ...r, id: 'b', repeat: 'once', date: '2026-02-03' }], '2026-01-01');
  assert.match(ics, /DTSTART:20260101T090000/); assert.match(ics, /Vitamins\\, iron/); assert.equal(ics.match(/RRULE/g).length, 1); assert.match(ics, /DTSTART:20260203T090000/);
  assert.ok(L.isDue(r, '2026-01-05', '09:01')); assert.ok(!L.isDue(r, '2026-01-05', '08:59')); assert.ok(!L.isDue({ ...r, done: '2026-01-05' }, '2026-01-05', '10:00'));
});
test('content is complete', () => { assert.equal(WEEKS.length, 42); assert.ok(WEEKS.every(w => w.baby && w.body && w.tip)); assert.equal(new Set(ARTICLES.map(a => a.id)).size, ARTICLES.length); });
