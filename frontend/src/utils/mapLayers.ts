import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point } from '@turf/helpers';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { addProtocol } from 'maplibre-gl';
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import type { LayerProps } from 'react-map-gl/maplibre';
import { QUEUE_COLORS, QUEUE_IDS, STATUS_COLORS } from '../constants/map';
import type { BaseMapType, MapColorMode } from '../types/map';

const pmtilesProtocol = new Protocol();
addProtocol('pmtiles', pmtilesProtocol.tile);

type ColorExpression = string | ExpressionSpecification;

const COLOR_TRANSITION = { duration: 450, delay: 0 } as const;
const OPACITY_TRANSITION = { duration: 280, delay: 0 } as const;
const WIDTH_TRANSITION = { duration: 240, delay: 0 } as const;

const LOCAL_PMTILES_URL = 'pmtiles:///tiles/if-oblast.pmtiles';

function buildColorExpression(
    mode: MapColorMode,
    offQueues: Set<string>,
    hasSchedules: boolean,
): ColorExpression {
  const firstQueue = QUEUE_IDS[0];
  if (!firstQueue) {
    return STATUS_COLORS.unknown;
  }

  const getQueueColor = (queue: string): string => {
    if (mode === 'queues' || !hasSchedules) {
      return QUEUE_COLORS[queue] ?? STATUS_COLORS.unknown;
    }
    return offQueues.has(queue) ? STATUS_COLORS.off : STATUS_COLORS.on;
  };

  const restPairs = QUEUE_IDS.slice(1).flatMap((queue) => [queue, getQueueColor(queue)]);

  return [
    'match',
    ['get', 'queue'],
    firstQueue,
    getQueueColor(firstQueue),
    ...restPairs,
    STATUS_COLORS.unknown,
  ];
}

function buildHighlightExpression<T extends number>(
    activeQueue: string | null,
    hoveredQueue: string | null,
    activeValue: T,
    hoverValue: T,
    dimmedOrDefaultValue: T,
): ExpressionSpecification | T {
  if (activeQueue && hoveredQueue && hoveredQueue !== activeQueue) {
    return [
      'case',
      ['==', ['get', 'queue'], activeQueue],
      activeValue,
      ['==', ['get', 'queue'], hoveredQueue],
      hoverValue,
      dimmedOrDefaultValue,
    ];
  }

  if (activeQueue) {
    return [
      'case',
      ['==', ['get', 'queue'], activeQueue],
      activeValue,
      dimmedOrDefaultValue,
    ];
  }

  if (hoveredQueue) {
    return [
      'case',
      ['==', ['get', 'queue'], hoveredQueue],
      hoverValue,
      dimmedOrDefaultValue,
    ];
  }

  return dimmedOrDefaultValue;
}

export function getQueueGlowLayer(
    activeQueue: string | null,
    hoveredQueue: string | null,
    mode: MapColorMode,
    offQueues: Set<string>,
    hasSchedules: boolean,
    isLightBase: boolean,
): LayerProps {
  const baseGlow = isLightBase ? 0.14 : 0.24;
  const focusGlow = isLightBase ? 0.34 : 0.48;

  const opacity = buildHighlightExpression(
      activeQueue,
      hoveredQueue,
      focusGlow,
      activeQueue ? baseGlow : focusGlow,
      activeQueue ? 0.05 : baseGlow,
  );

  return {
    id: 'queue-sections-glow',
    type: 'line',
    layout: {
      'line-join': 'round',
      'line-cap': 'round',
    },
    paint: {
      'line-color': buildColorExpression(mode, offQueues, hasSchedules),
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 4, 15, 9],
      'line-blur': 5,
      'line-opacity': opacity,
      'line-color-transition': COLOR_TRANSITION,
      'line-opacity-transition': OPACITY_TRANSITION,
    },
  };
}

export function getQueueFillLayer(
    activeQueue: string | null,
    hoveredQueue: string | null,
    mode: MapColorMode,
    offQueues: Set<string>,
    hasSchedules: boolean,
    isLightBase: boolean,
): LayerProps {
  const baseOpacity = isLightBase ? 0.28 : 0.35;
  const hoverOpacity = isLightBase ? 0.42 : 0.48;
  const activeOpacity = isLightBase ? 0.52 : 0.58;

  const fillOpacity = buildHighlightExpression(
      activeQueue,
      hoveredQueue,
      activeOpacity,
      activeQueue ? 0.24 : hoverOpacity,
      activeQueue ? 0.1 : baseOpacity,
  );

  return {
    id: 'queue-sections-fill',
    type: 'fill',
    paint: {
      'fill-color': buildColorExpression(mode, offQueues, hasSchedules),
      'fill-opacity': fillOpacity,
      'fill-antialias': true,
      'fill-color-transition': COLOR_TRANSITION,
      'fill-opacity-transition': OPACITY_TRANSITION,
    },
  };
}

export function getQueueLineLayer(
    activeQueue: string | null,
    hoveredQueue: string | null,
    mode: MapColorMode,
    offQueues: Set<string>,
    hasSchedules: boolean,
): LayerProps {
  const lineWidth: number | ExpressionSpecification =
      activeQueue || hoveredQueue
          ? buildHighlightExpression(
              activeQueue,
              hoveredQueue,
              2.6,
              activeQueue ? 1.8 : 2.4,
              activeQueue ? 0.7 : 1.2,
          )
          : ['interpolate', ['linear'], ['zoom'], 11, 0.9, 15, 2.0];

  const lineOpacity = buildHighlightExpression(
      activeQueue,
      hoveredQueue,
      0.96,
      activeQueue ? 0.65 : 0.98,
      activeQueue ? 0.25 : 0.82,
  );

  return {
    id: 'queue-sections-outline',
    type: 'line',
    layout: {
      'line-join': 'round',
      'line-cap': 'round',
    },
    paint: {
      'line-color': buildColorExpression(mode, offQueues, hasSchedules),
      'line-width': lineWidth,
      'line-opacity': lineOpacity,
      'line-blur': 0.35,
      'line-color-transition': COLOR_TRANSITION,
      'line-width-transition': WIDTH_TRANSITION,
      'line-opacity-transition': OPACITY_TRANSITION,
    },
  };
}

export function getQueueLabelLayer(
    activeQueue: string | null,
    hoveredQueue: string | null,
    isLightBase: boolean,
): LayerProps {
  const textOpacity = buildHighlightExpression(
      activeQueue,
      hoveredQueue,
      1,
      activeQueue ? 0.75 : 1,
      activeQueue ? 0.22 : 0.92,
  );

  return {
    id: 'queue-sections-label',
    type: 'symbol',
    minzoom: 11.8,
    layout: {
      'text-field': ['get', 'queue'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 12, 12, 16, 16],
      'text-font': ['Noto Sans Bold'],
      'symbol-placement': 'point',
      'text-allow-overlap': false,
    },
    paint: {
      'text-color': isLightBase ? '#0f172a' : '#ffffff',
      'text-halo-color': isLightBase ? 'rgba(255, 255, 255, 0.92)' : 'rgba(15, 23, 42, 0.88)',
      'text-halo-width': 1.8,
      'text-opacity': textOpacity,
      'text-opacity-transition': OPACITY_TRANSITION,
    },
  };
}

export async function resolveBaseMapStyle(mapType: BaseMapType): Promise<StyleSpecification> {
  return createBaseMapStyle(mapType);
}

export function createBaseMapStyle(mapType: BaseMapType): StyleSpecification {
  const isSatellite = mapType === 'satellite';
  const isDark = mapType === 'dark';

  const sources: StyleSpecification['sources'] = isSatellite
      ? {
        esriSatellite: {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: 'Tiles &copy; Esri',
        },
      }
      : {
        openmaptiles: {
          type: 'vector',
          url: LOCAL_PMTILES_URL,
          attribution: '&copy; OpenStreetMap contributors',
        },
      };

  const layers: StyleSpecification['layers'] = isSatellite
      ? [
        {
          id: 'satellite-tiles',
          type: 'raster',
          source: 'esriSatellite',
          minzoom: 0,
          maxzoom: 19,
          paint: {
            'raster-brightness-max': 0.85,
            'raster-contrast': 0.1,
          },
        },
      ]
      : [
        {
          id: 'background',
          type: 'background',
          paint: {
            'background-color': isDark ? '#0f172a' : '#f1f5f9',
          },
        },
        {
          id: 'landuse-residential',
          type: 'fill',
          source: 'openmaptiles',
          'source-layer': 'landuse',
          filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood']]],
          paint: {
            'fill-color': isDark ? '#141e33' : '#e2e8f0',
            'fill-opacity': 0.7,
          },
        },
        {
          id: 'landcover-wood',
          type: 'fill',
          source: 'openmaptiles',
          'source-layer': 'landcover',
          filter: ['in', ['get', 'class'], ['literal', ['wood', 'forest', 'grass']]],
          paint: {
            'fill-color': isDark ? '#132a24' : '#dcfce7',
            'fill-opacity': 0.55,
          },
        },
        {
          id: 'park',
          type: 'fill',
          source: 'openmaptiles',
          'source-layer': 'park',
          paint: {
            'fill-color': isDark ? '#142e27' : '#bbf7d0',
            'fill-opacity': 0.6,
          },
        },
        {
          id: 'water',
          type: 'fill',
          source: 'openmaptiles',
          'source-layer': 'water',
          paint: {
            'fill-color': isDark ? '#172a45' : '#bae6fd',
          },
        },
        {
          id: 'waterway',
          type: 'line',
          source: 'openmaptiles',
          'source-layer': 'waterway',
          paint: {
            'line-color': isDark ? '#1e3a5f' : '#7dd3fc',
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 14, 2.2],
          },
        },
        {
          id: 'boundary-admin',
          type: 'line',
          source: 'openmaptiles',
          'source-layer': 'boundary',
          filter: ['in', ['get', 'admin_level'], ['literal', [4, 6]]],
          paint: {
            'line-color': isDark ? '#334155' : '#94a3b8',
            'line-width': 1,
            'line-dasharray': [3, 2],
          },
        },
        {
          id: 'buildings',
          type: 'fill',
          source: 'openmaptiles',
          'source-layer': 'building',
          minzoom: 13,
          paint: {
            'fill-color': isDark ? '#1e293b' : '#cbd5e1',
            'fill-outline-color': isDark ? '#334155' : '#94a3b8',
            'fill-opacity': 0.85,
          },
        },
        {
          id: 'railway',
          type: 'line',
          source: 'openmaptiles',
          'source-layer': 'transportation',
          filter: ['==', ['get', 'class'], 'rail'],
          paint: {
            'line-color': isDark ? '#475569' : '#94a3b8',
            'line-width': 1.2,
            'line-dasharray': [4, 3],
          },
        },
        {
          id: 'roads-minor',
          type: 'line',
          source: 'openmaptiles',
          'source-layer': 'transportation',
          minzoom: 12,
          filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'track', 'path']]],
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': isDark ? '#273549' : '#ffffff',
            'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 4.5],
          },
        },
        {
          id: 'roads-secondary',
          type: 'line',
          source: 'openmaptiles',
          'source-layer': 'transportation',
          filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary']]],
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': isDark ? '#3b4d66' : '#fef08a',
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.8, 15, 6],
          },
        },
        {
          id: 'roads-primary',
          type: 'line',
          source: 'openmaptiles',
          'source-layer': 'transportation',
          filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
          layout: {
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': isDark ? '#4b6382' : '#fde047',
            'line-width': ['interpolate', ['linear'], ['zoom'], 7, 1.2, 15, 8],
          },
        },
        {
          id: 'housenumber-labels',
          type: 'symbol',
          source: 'openmaptiles',
          'source-layer': 'housenumber',
          minzoom: 15,
          layout: {
            'text-field': ['to-string', ['get', 'housenumber']],
            'text-font': ['Noto Sans Regular'],
            'text-size': 10,
          },
          paint: {
            'text-color': isDark ? '#94a3b8' : '#475569',
            'text-halo-color': isDark ? '#0f172a' : '#ffffff',
            'text-halo-width': 1,
          },
        },
        {
          id: 'road-labels',
          type: 'symbol',
          source: 'openmaptiles',
          'source-layer': 'transportation_name',
          minzoom: 12,
          layout: {
            'symbol-placement': 'line',
            'text-field': ['coalesce', ['get', 'name:uk'], ['get', 'name'], ['get', 'name:latin']],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10, 16, 13],
            'text-max-angle': 30,
          },
          paint: {
            'text-color': isDark ? '#cbd5e1' : '#334155',
            'text-halo-color': isDark ? '#0f172a' : '#ffffff',
            'text-halo-width': 1.4,
          },
        },
        {
          id: 'place-villages',
          type: 'symbol',
          source: 'openmaptiles',
          'source-layer': 'place',
          minzoom: 9,
          filter: [
            'in',
            ['get', 'class'],
            ['literal', ['village', 'hamlet', 'suburb', 'neighbourhood', 'isolated_dwelling']],
          ],
          layout: {
            'text-field': ['coalesce', ['get', 'name:uk'], ['get', 'name'], ['get', 'name:latin']],
            'text-font': ['Noto Sans Regular'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10, 14, 13],
          },
          paint: {
            'text-color': isDark ? '#cbd5e1' : '#334155',
            'text-halo-color': isDark ? '#0f172a' : '#ffffff',
            'text-halo-width': 1.5,
          },
        },
        {
          id: 'place-cities',
          type: 'symbol',
          source: 'openmaptiles',
          'source-layer': 'place',
          filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
          layout: {
            'text-field': ['coalesce', ['get', 'name:uk'], ['get', 'name'], ['get', 'name:latin']],
            'text-font': ['Noto Sans Bold'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 7, 11, 13, 17],
          },
          paint: {
            'text-color': isDark ? '#f8fafc' : '#0f172a',
            'text-halo-color': isDark ? '#0f172a' : '#ffffff',
            'text-halo-width': 1.8,
          },
        },
      ];

  return {
    version: 8,
    glyphs: `${window.location.origin}/fonts/{fontstack}/{range}.pbf`,
    transition: {
      duration: 450,
      delay: 0,
    },
    sources,
    layers,
  };
}

export function findQueueAtPoint(
    sections: FeatureCollection | null,
    longitude: number,
    latitude: number,
): string | null {
  if (!sections) return null;

  const targetPoint = point([longitude, latitude]);

  for (const feature of sections.features) {
    const geometry = feature.geometry;
    if (!geometry) continue;

    if (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') {
      if (booleanPointInPolygon(targetPoint, geometry as Polygon | MultiPolygon)) {
        return feature.properties?.queue ? String(feature.properties.queue) : null;
      }
    }
  }

  return null;
}