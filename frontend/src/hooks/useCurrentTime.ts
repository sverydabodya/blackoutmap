import { useCallback, useEffect, useState } from 'react';
import { TIME_REFRESH_INTERVAL_MS } from '../constants/map';

export function useCurrentTime(): [Date, () => void] {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, TIME_REFRESH_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, []);

  const refreshNow = useCallback(() => {
    setNow(new Date());
  }, []);

  return [now, refreshNow];
}
