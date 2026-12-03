export type MapColorMode = 'status' | 'queues';

export type BaseMapType = 'dark' | 'light' | 'satellite';

export interface BaseMapOption {
  id: BaseMapType;
  label: string;
  icon: string;
}

export interface Coordinates {
  longitude: number;
  latitude: number;
}

export interface SelectedSection extends Coordinates {
  queue: string;
}

export interface LocationSearchResult {
  osmId: number;
  city: string;
  street: string;
  house: string;
  displayName: string;
  lon: number;
  lat: number;
}
