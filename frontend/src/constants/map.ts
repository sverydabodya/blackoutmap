import type { BaseMapOption } from '../types/map';

export const INITIAL_VIEW = {
  longitude: 24.62,
  latitude: 48.62,
  zoom: 7.4,
} as const;

export const MAP_BOUNDS: [number, number, number, number] = [22.4, 47.0, 26.8, 50.2];

export const MAP_ZOOM_RANGE = {
  min: 6.8,
  max: 18,
} as const;

export const BASE_MAP_OPTIONS: readonly BaseMapOption[] = [
  { id: 'dark', label: 'Темна', icon: '🌙' },
  { id: 'light', label: 'Світла', icon: '☀️' },
  { id: 'satellite', label: 'Супутник', icon: '🛰️' },
];

export const QUEUE_COLORS: Record<string, string> = {
  '1.1': '#ef4444',
  '1.2': '#f97316',
  '2.1': '#f59e0b',
  '2.2': '#eab308',
  '3.1': '#84cc16',
  '3.2': '#22c55e',
  '4.1': '#10b981',
  '4.2': '#06b6d4',
  '5.1': '#0ea5e9',
  '5.2': '#3b82f6',
  '6.1': '#8b5cf6',
  '6.2': '#ec4899',
};

export const QUEUE_IDS = Object.keys(QUEUE_COLORS);

export const STATUS_COLORS = {
  on: '#22c55e',
  off: '#ef4444',
  partial: '#f59e0b',
  unknown: '#64748b',
} as const;

export const TIMELINE_MAX_MINUTES = 1425; // 23:45
export const TIME_STEP_MINUTES = 15;
export const TOMORROW_DEFAULT_MINUTES = 8 * 60; // 08:00
export const TIME_REFRESH_INTERVAL_MS = 30_000;