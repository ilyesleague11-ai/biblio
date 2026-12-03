import { addDays } from "./dates";

/** 6 fenêtres [-7i-6, -7i] jours (bornes incluses), de la plus ancienne (i=5) à la plus récente (i=0). */
export function weeklyBuckets(dates: string[], today: string): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 5; i >= 0; i--) {
    const a = addDays(today, -7 * i - 6);
    const b = addDays(today, -7 * i);
    out.push([i, dates.filter((d) => d >= a && d <= b).length]);
  }
  return out;
}
