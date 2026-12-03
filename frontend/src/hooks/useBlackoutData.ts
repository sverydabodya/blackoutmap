import { useCallback, useEffect, useState } from 'react';
import type { FeatureCollection } from 'geojson';
import { fetchAllSchedules, fetchQueueSections } from '../api/mapApi';
import type { SchedulesMap } from '../types/schedule';

interface BlackoutDataState {
  sections: FeatureCollection | null;
  schedules: SchedulesMap;
  isLoading: boolean;
  error: string | null;
  reload: () => void;
}

export function useBlackoutData(): BlackoutDataState {
  const [sections, setSections] = useState<FeatureCollection | null>(null);
  const [schedules, setSchedules] = useState<SchedulesMap>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTrigger, setReloadTrigger] = useState(0);

  const reload = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTrigger((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    Promise.all([
      fetchQueueSections(controller.signal),
      fetchAllSchedules(controller.signal),
    ])
      .then(([sectionsData, schedulesData]) => {
        if (!active) return;
        setSections(sectionsData);
        setSchedules(schedulesData);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : 'Не вдалося завантажити дані карти';
        console.error('Помилка ініціалізації карти:', err);
        setError(message);
        setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadTrigger]);

  return { sections, schedules, isLoading, error, reload };
}
