import { useCallback, useState } from 'react';
import { getStoredItem, setStoredItem } from '../utils/storage';

/**
 * Зберігає стан у localStorage з валідацією збереженого значення.
 */
export function usePersistedState<T extends string>(
  storageKey: string,
  defaultValue: T,
  isValid: (value: string) => value is T,
): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const raw = getStoredItem(storageKey);
    return raw !== null && isValid(raw) ? raw : defaultValue;
  });

  const setPersistedValue = useCallback(
    (next: T) => {
      setValue(next);
      setStoredItem(storageKey, next);
    },
    [storageKey],
  );

  return [value, setPersistedValue];
}
