import { isDate, clamp, isoLocal } from './logic.js';
const KEY = 'pipling.v1';
export const GOALS = ['cycle', 'conceive', 'pregnancy'];
const str = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : '';
const num = (v, a, b, d) => Number.isFinite(v) ? clamp(v, a, b) : d;
const list = v => Array.isArray(v) ? v : [];
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const id = v => /^[\w-]{1,40}$/.test(v) ? v : newId();
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Turn anything (saved data, an imported backup) into a safe, complete state. */
export function normalise(raw) {
  const s = obj(raw), pr = obj(s.preg), pa = obj(s.partner), logs = {};
  for (const [d, l0] of Object.entries(obj(s.logs))) {
    if (!isDate(d)) continue;
    const l = obj(l0);
    logs[d] = {
      moods: list(l.moods).map(x => str(x, 40)).filter(Boolean), symptoms: list(l.symptoms).map(x => str(x, 40)).filter(Boolean),
      flow: ['light', 'medium', 'heavy'].includes(l.flow) ? l.flow : '', weight: num(l.weight, 20, 350, null),
      steps: Math.round(num(l.steps, 0, 200000, 0)), water: Math.round(num(l.water, 0, 30, 0)), note: str(l.note, 2000),
    };
  }
  const lmp = isDate(pr.lmp) ? pr.lmp : null;
  let goal = GOALS.includes(s.goal) ? s.goal : 'cycle';
  if (goal === 'pregnancy' && !lmp) goal = 'cycle';
  const pin = obj(s.pin);
  return {
    v: 1, setup: s.setup === true, name: str(s.name, 40), avatar: Math.round(num(s.avatar, 0, 5, 0)), goal,
    cycleLen: Math.round(num(s.cycleLen, 18, 60, 28)), periodLen: Math.round(num(s.periodLen, 1, 12, 5)),
    periodDays: [...new Set(list(s.periodDays).filter(isDate))].sort(), logs,
    preg: { lmp, first: typeof pr.first === 'boolean' ? pr.first : null, stress: str(pr.stress, 40), diet: str(pr.diet, 40) },
    reminders: list(s.reminders).map(obj).filter(r => /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)).map(r => ({
      id: id(r.id), label: str(r.label, 80) || 'Reminder', time: r.time, repeat: ['daily', 'weekly', 'once'].includes(r.repeat) ? r.repeat : 'daily',
      date: isDate(r.date) ? r.date : isoLocal(), on: r.on !== false, done: isDate(r.done) ? r.done : '' })),
    notes: list(s.notes).map(obj).filter(n => isDate(n.date)).map(n => ({ id: id(n.id), topic: str(n.topic, 40), text: str(n.text, 4000), date: n.date })),
    saved: list(s.saved).filter(x => /^[\w-]{1,30}$/.test(x)), read: list(s.read).filter(x => /^[\w-]{1,30}$/.test(x)),
    partner: { name: str(pa.name, 40), stage: pa.stage !== false, mood: pa.mood === true, help: pa.help !== false },
    units: s.units === 'imperial' ? 'imperial' : 'metric', weekStart: s.weekStart === 1 ? 1 : 0,
    tipSeen: s.tipSeen === true, stepGoal: Math.round(num(s.stepGoal, 500, 60000, 7000)),
    pin: /^[0-9a-f]{64}$/.test(pin.hash) && /^[0-9a-f]{32}$/.test(pin.salt) ? { hash: pin.hash, salt: pin.salt } : null,
  };
}
export function load() {
  try { return normalise(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return normalise({}); }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export const wipe = () => localStorage.removeItem(KEY);

const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function derive(code, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 150000, salt: new TextEncoder().encode(salt) }, key, 256));
}
export async function makePin(code) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await derive(code, salt) };
}
export const checkPin = async (code, pin) => await derive(code, pin.salt) === pin.hash;
