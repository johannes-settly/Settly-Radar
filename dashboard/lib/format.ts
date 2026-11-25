export function fmt(n: number, compact = false) {
  if (compact && n >= 1000) return `${n / 1000}k`;
  return new Intl.NumberFormat("en-GB").format(Math.round(n));
}
