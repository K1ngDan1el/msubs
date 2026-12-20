export function nextCharge({ day, month, cycle }, today) {
  const year = today.getFullYear();
  const annual = cycle === "annual";
  const m = annual ? month : today.getMonth();
  function date(y, m) {
    return new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
  }
  const current = date(year, m);
  if (current >= new Date(year, today.getMonth(), today.getDate()))
    return current;
  return annual ? date(year + 1, m) : date(year, m + 1);
}
export function monthly(s) {
  return s.cycle === "annual" ? s.price / 12 : s.price;
}
export function remaining(date, today) {
  const utc = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return (utc(date) - utc(today)) / 86400000;
}
