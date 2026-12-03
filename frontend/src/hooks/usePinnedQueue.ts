import { useCallback, useState } from 'react';
import { PINNED_QUEUE_STORAGE_KEY } from '../constants/storage';
import { getStoredItem, removeStoredItem, setStoredItem } from '../utils/storage';

interface PinnedQueueState {
  pinnedQueue: string | null;
  togglePinQueue: (queue: string) => void;
  unpinQueue: () => void;
}

export function usePinnedQueue(): PinnedQueueState {
  const [pinnedQueue, setPinnedQueue] = useState<string | null>(() =>
    getStoredItem(PINNED_QUEUE_STORAGE_KEY),
  );

  const togglePinQueue = useCallback((queue: string) => {
    setPinnedQueue((prev) => {
      const next = prev === queue ? null : queue;
      if (next) {
        setStoredItem(PINNED_QUEUE_STORAGE_KEY, next);
      } else {
        removeStoredItem(PINNED_QUEUE_STORAGE_KEY);
      }
      return next;
    });
  }, []);

  const unpinQueue = useCallback(() => {
    setPinnedQueue(null);
    removeStoredItem(PINNED_QUEUE_STORAGE_KEY);
  }, []);

  return { pinnedQueue, togglePinQueue, unpinQueue };
}
