/**
 * Small, defensive wrapper around localStorage for the history panels.
 * Storage can be unavailable (private mode, blocked cookies) or hold stale data,
 * so every read returns a safe value and every write reports failure with an Error.
 */

export function readRecords<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function writeRecords<T>(key: string, records: readonly T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(records));
  } catch {
    throw new Error('History could not be saved in this browser.');
  }
}

export function clearRecords(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    throw new Error('History could not be cleared in this browser.');
  }
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
