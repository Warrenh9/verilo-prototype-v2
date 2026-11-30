/**
 * Demo clock. The scripted scenario was written with the qualification run on Nov 12, 2026.
 * Every scenario date is shifted by the same number of days so the run always lands on
 * today's date and nothing on screen looks stale. Model snapshot IDs and policy dates
 * (wording effective dates, claim event dates) are deliberately NOT shifted.
 */
const ANCHOR = Date.UTC(2026, 10, 12); // Nov 12, 2026, the scripted run day
const DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function todayUtc() {
  const n = new Date();
  return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
}

/** Days added to every scenario date. Never negative, so the scenario never moves backwards. */
export const DEMO_OFFSET_DAYS = Math.max(0, Math.round((todayUtc() - ANCHOR) / DAY));

const shift = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d) + DEMO_OFFSET_DAYS * DAY);
const pad = (n: number) => String(n).padStart(2, "0");

/** Shift every YYYY-MM-DD inside a string (ids, ISO timestamps). */
export function shiftIso(s: string): string {
  return s.replace(/(\d{4})-(\d{2})-(\d{2})/g, (_, y, m, d) => {
    const t = shift(+y, +m - 1, +d);
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  });
}

/** Shift every "Nov 12, 2026" / "November 12, 2026" (and the older "12 Nov 2026") inside a string. Output is US style. */
export function shiftText(s: string): string {
  const out = (y: string, mon: string, d: string, long: boolean) => {
    const t = shift(+y, MONTHS.indexOf(mon), +d);
    return `${(long ? LONG_MONTHS : MONTHS)[t.getUTCMonth()]} ${t.getUTCDate()}, ${t.getUTCFullYear()}`;
  };
  return s.replace(/\b(?:(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)([a-z]*) (\d{1,2}), (\d{4})|(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)([a-z]*) (\d{4}))\b/g,
    (_, m1, r1, d1, y1, d2, m2, r2, y2) => m1 ? out(y1, m1, d1, r1.length > 0) : out(y2, m2, d2, r2.length > 0));
}

/** Shift both formats. Use on any scenario string that contains a date. */
export const sd = (s: string) => shiftText(shiftIso(s));

/** "Nov 12, 2026" → "Nov 12" (drop the year for compact tables). */
export const noYear = (s: string) => s.replace(/,? \d{4}\b/, "");
