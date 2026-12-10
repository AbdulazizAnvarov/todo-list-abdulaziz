/** Date helpers. All "day keys" are local calendar dates in the user's timezone, formatted YYYY-MM-DD. */

export function dateKeyInTz(tz: string, d: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  }
}

export function addDays(key: string, days: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  return Math.round(
    (new Date(`${a}T00:00:00Z`).getTime() - new Date(`${b}T00:00:00Z`).getTime()) / 86400000
  );
}

/** Monday=0 ... Sunday=6 (or Sunday=0 when weekStartsOn is sunday). */
export function startOfWeekKey(key: string, weekStartsOn: "monday" | "sunday" = "monday"): string {
  const d = new Date(`${key}T12:00:00Z`);
  const day = d.getUTCDay(); // 0 sun
  const offset = weekStartsOn === "sunday" ? day : (day + 6) % 7;
  return addDays(key, -offset);
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let cursor = from;
  const guard = diffDays(to, from);
  for (let i = 0; i <= guard && i < 400; i++) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

export function monthKeyOf(key: string): string {
  return key.slice(0, 7);
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthDays(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const n = daysInMonth(month);
  return Array.from({ length: n }, (_, i) =>
    `${month}-${String(i + 1).padStart(2, "0")}`
  );
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function formatDate(key: string | null | undefined, opts?: Intl.DateTimeFormatOptions): string {
  if (!key) return "—";
  const d = new Date(`${key}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(opts || {}),
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

export function relativeTime(iso: string): string {
  const d = new Date(iso).getTime();
  const diff = Date.now() - d;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso.slice(0, 10), { year: "numeric" });
}

export function greetingFor(hour: number): string {
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function hourInTz(tz: string): number {
  try {
    return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hour12: false }).format(new Date()));
  } catch {
    return new Date().getHours();
  }
}
