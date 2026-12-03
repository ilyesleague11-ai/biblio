// Dates "métier" : toujours des chaînes YYYY-MM-DD dans le fuseau BUSINESS_TZ (défaut Africa/Tunis).
// En base, les colonnes sont de type DATE (aucun décalage UTC possible).
const tz = () => process.env.BUSINESS_TZ || "Africa/Tunis";

export function todayStr(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export const toDate = (s: string): Date => new Date(`${s}T00:00:00.000Z`);
export const iso = (d: Date): string => d.toISOString().slice(0, 10);

export function addDays(s: string, n: number): string {
  const d = toDate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/** Nombre de jours de a vers b (b - a). */
export const daysBetween = (a: string, b: string): number =>
  Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);

export const fmtFr = (s: string): string =>
  toDate(s).toLocaleDateString("fr-FR", { timeZone: "UTC" });
