const MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "Jun.", "Jul.", "Aug.", "Sep.", "Oct.", "Nov.", "Dec."];

export function num(n: number | null | undefined) {
  return n == null ? "n/a" : new Intl.NumberFormat("en-GB").format(Math.round(n));
}

export function compact(n: number) {
  return n >= 10_000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : num(n);
}

export function score(n: number, digits = 2) {
  return n.toFixed(digits);
}

export function date(iso: string | null | undefined, withYear = true) {
  if (!iso) return "n/a";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}

export function euro(n: number | null | undefined) {
  return n == null ? "n/a" : `€ ${num(n)}`;
}

export function shortName(name: string) {
  return name.replace(/\s+(B\.?V\.?|N\.?V\.?|Holding)$/i, "").replace(/\s+Global Content$/, "").trim();
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${num(n)} ${n === 1 ? one : many}`;
}

export function isoWeek(iso: string) {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  firstThursday.setUTCDate(firstThursday.getUTCDate() + 3 - ((firstThursday.getUTCDay() + 6) % 7));
  return 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
}
