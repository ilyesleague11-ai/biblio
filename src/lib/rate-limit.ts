// Limiteur en mémoire (suffisant pour une instance unique ; utiliser Redis en multi-instances).
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, number[]>();

const recent = (key: string) => {
  const now = Date.now();
  const list = (failures.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  failures.set(key, list);
  return list;
};
export const isLimited = (key: string) => recent(key).length >= MAX_FAILURES;
export const recordFailure = (key: string) => void failures.set(key, [...recent(key), Date.now()]);
export const clearFailures = (key: string) => void failures.delete(key);
