import { useEffect, useState } from 'react';

/**
 * Follows `value` after it has stopped changing for `delayMs`. A change to or from null is applied at once,
 * so adding a function shows its analysis immediately while a moving slider does not recompute it every frame.
 */
export function useDebouncedValue<T>(value: T | null, delayMs: number): T | null {
  const [debounced, setDebounced] = useState<T | null>(value);
  useEffect(() => {
    if (Object.is(value, debounced)) return undefined;
    if (value === null || debounced === null) {
      setDebounced(value);
      return undefined;
    }
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, debounced, delayMs]);
  return debounced;
}
