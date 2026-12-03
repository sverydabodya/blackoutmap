import type { FeatureCollection } from 'geojson';
import type { LocationSearchResult } from '../types/map';
import type { SchedulesMap } from '../types/schedule';

async function fetchJson<T>(url: string, errorPrefix: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`${errorPrefix} (HTTP ${response.status})`);
  }

  return response.json() as Promise<T>;
}

export function fetchQueueSections(signal?: AbortSignal): Promise<FeatureCollection> {
  return fetchJson<FeatureCollection>('/api/map/sections', 'Не вдалося завантажити секції карти', signal);
}

export function fetchAllSchedules(signal?: AbortSignal): Promise<SchedulesMap> {
  return fetchJson<SchedulesMap>('/api/schedule', 'Не вдалося завантажити графіки відключень', signal);
}

export function searchLocations(
    query: string,
    signal?: AbortSignal,
): Promise<LocationSearchResult[]> {
  const params = new URLSearchParams({ location: query });
  return fetchJson<LocationSearchResult[]>(
      `/api/map/location?${params.toString()}`,
      'Не вдалося виконати пошук адреси',
      signal,
  );
}