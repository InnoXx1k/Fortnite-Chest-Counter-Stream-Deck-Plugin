const pad = (n) => String(n).padStart(2, "0");

/** Local date as YYYY-MM-DD. */
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Monday 00:00 (local time) of the week that contains d. */
export function weekStart(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}

export function dayStart(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** The 7 day keys of the week that contains d, Monday first. */
export function weekDays(d = new Date()) {
  const s = weekStart(d);
  const out = [];
  for (let i = 0; i < 7; i++) out.push(dayKey(new Date(s.getFullYear(), s.getMonth(), s.getDate() + i)));
  return out;
}
