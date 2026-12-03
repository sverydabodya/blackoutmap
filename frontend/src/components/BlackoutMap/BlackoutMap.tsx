import { useEffect, useMemo, useRef, useState } from 'react';
import MapLibreMap, {
    Layer,
    Marker,
    NavigationControl,
    Popup,
    Source,
    type MapLayerMouseEvent,
    type MapRef,
} from 'react-map-gl/maplibre';
import type { Feature, FeatureCollection, Polygon } from 'geojson';
import type { StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

import oblastBoundaryRaw from '../../assets/if-oblast.json';
import {
    INITIAL_VIEW,
    MAP_BOUNDS,
    MAP_ZOOM_RANGE,
    STATUS_COLORS,
} from '../../constants/map';
import type {
    BaseMapType,
    Coordinates,
    LocationSearchResult,
    MapColorMode,
    SelectedSection,
} from '../../types/map';
import type { SchedulesMap } from '../../types/schedule';
import { formatTimeUa } from '../../utils/dateTime';
import {
    createBaseMapStyle,
    findQueueAtPoint,
    getQueueFillLayer,
    getQueueGlowLayer,
    getQueueLabelLayer,
    getQueueLineLayer,
    resolveBaseMapStyle,
} from '../../utils/mapLayers';
import { getQueuePowerState } from '../../utils/schedule';
import styles from './BlackoutMap.module.css';

const oblastBoundary = oblastBoundaryRaw as Feature<Polygon>;

function buildOblastMask(boundary: Feature<Polygon>): Feature<Polygon> {
    const worldRing = [
        [-180, -90],
        [180, -90],
        [180, 90],
        [-180, 90],
        [-180, -90],
    ];

    return {
        type: 'Feature',
        properties: {},
        geometry: {
            type: 'Polygon',
            coordinates: [worldRing, boundary.geometry.coordinates[0]],
        },
    };
}

interface BlackoutMapProps {
    baseMap: BaseMapType;
    sections: FeatureCollection | null;
    schedules: SchedulesMap;
    hasDaySchedule: boolean;
    activeQueue: string | null;
    colorMode: MapColorMode;
    offQueues: Set<string>;
    now: Date;
    pinnedQueue: string | null;
    onTogglePinQueue: (queue: string) => void;
    searchedLocation: { item: LocationSearchResult; timestamp: number } | null;
}

export function BlackoutMap({
                                baseMap,
                                sections,
                                schedules,
                                hasDaySchedule,
                                activeQueue,
                                colorMode,
                                offQueues,
                                now,
                                pinnedQueue,
                                onTogglePinQueue,
                                searchedLocation,
                            }: BlackoutMapProps) {
    const mapRef = useRef<MapRef | null>(null);
    const [selected, setSelected] = useState<SelectedSection | null>(null);
    const [hoveredQueue, setHoveredQueue] = useState<string | null>(null);
    const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
    const [locating, setLocating] = useState(false);
    const [locationError, setLocationError] = useState<string | null>(null);
    const [searchedAddressLabel, setSearchedAddressLabel] = useState<string | null>(null);
    const [mapStyle, setMapStyle] = useState<StyleSpecification>(() =>
        createBaseMapStyle(baseMap),
    );

    const isMobileViewport = () =>
        typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;

    const flyToWithMobileOffset = (longitude: number, latitude: number, zoom: number, duration: number) => {
        const mobile = isMobileViewport();
        mapRef.current?.flyTo({
            center: [longitude, latitude],
            zoom,
            duration,
            // На мобільному зміщуємо точку трохи нижче центру екрана, щоб Popup над нею не ховався під верхньою панеллю
            offset: mobile ? [0, 75] : [0, 0],
        });
    };

    useEffect(() => {
        let isCancelled = false;

        resolveBaseMapStyle(baseMap)
            .then((resolvedStyle) => {
                if (!isCancelled) {
                    setMapStyle(resolvedStyle);
                }
            })
            .catch((err) => {
                console.error('Не вдалося завантажити повний стиль карти:', err);
                if (!isCancelled) {
                    setMapStyle(createBaseMapStyle(baseMap));
                }
            });

        return () => {
            isCancelled = true;
        };
    }, [baseMap]);

    useEffect(() => {
        if (!searchedLocation) return;
        const { item } = searchedLocation;

        setUserLocation({
            longitude: item.lon,
            latitude: item.lat,
        });
        setSearchedAddressLabel(item.displayName);
        setHoveredQueue(null);

        flyToWithMobileOffset(item.lon, item.lat, 16.5, 1300);

        const detectedQueue = findQueueAtPoint(sections, item.lon, item.lat);
        if (detectedQueue) {
            setSelected({
                longitude: item.lon,
                latitude: item.lat,
                queue: detectedQueue,
            });
        } else {
            setSelected(null);
        }
    }, [searchedLocation, sections]);

    const isLightBase = baseMap === 'light';
    const oblastMask = useMemo(() => buildOblastMask(oblastBoundary), []);

    const glowLayer = useMemo(
        () =>
            getQueueGlowLayer(
                activeQueue,
                hoveredQueue,
                colorMode,
                offQueues,
                hasDaySchedule,
                isLightBase,
            ),
        [activeQueue, hoveredQueue, colorMode, offQueues, hasDaySchedule, isLightBase],
    );

    const fillLayer = useMemo(
        () =>
            getQueueFillLayer(
                activeQueue,
                hoveredQueue,
                colorMode,
                offQueues,
                hasDaySchedule,
                isLightBase,
            ),
        [activeQueue, hoveredQueue, colorMode, offQueues, hasDaySchedule, isLightBase],
    );

    const lineLayer = useMemo(
        () => getQueueLineLayer(activeQueue, hoveredQueue, colorMode, offQueues, hasDaySchedule),
        [activeQueue, hoveredQueue, colorMode, offQueues, hasDaySchedule],
    );

    const labelLayer = useMemo(
        () => getQueueLabelLayer(activeQueue, hoveredQueue, isLightBase),
        [activeQueue, hoveredQueue, isLightBase],
    );

    const handleLocateMe = () => {
        if (!navigator.geolocation) {
            setLocationError('Ваш браузер не підтримує геолокацію.');
            return;
        }

        setSearchedAddressLabel(null);
        setLocating(true);
        setLocationError(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { longitude, latitude } = position.coords;
                setUserLocation({ longitude, latitude });
                setLocating(false);

                flyToWithMobileOffset(longitude, latitude, 15.5, 1400);

                const detectedQueue = findQueueAtPoint(sections, longitude, latitude);
                if (detectedQueue) {
                    setSelected({ longitude, latitude, queue: detectedQueue });
                }
            },
            (err) => {
                setLocating(false);
                console.error('Помилка геолокації:', err);
                setLocationError('Не вдалося визначити місцезнаходження. Перевірте дозвіл у браузері.');
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    };

    const handleMouseMove = (event: MapLayerMouseEvent) => {
        // Ігноруємо емуляцію mousemove після тапу на сенсорних екранах
        if (event.originalEvent && 'sourceCapabilities' in event.originalEvent) {
            const caps = (event.originalEvent as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities;
            if (caps?.firesTouchEvents) return;
        }

        const queue = event.features?.[0]?.properties?.queue;
        const nextHovered = queue ? String(queue) : null;
        setHoveredQueue((prev) => (prev === nextHovered ? prev : nextHovered));
    };

    const handleMouseLeave = () => {
        setHoveredQueue(null);
    };

    const handleMapClick = (event: MapLayerMouseEvent) => {
        setHoveredQueue(null);

        if (searchedAddressLabel) {
            setSearchedAddressLabel(null);
            setUserLocation(null);
        }

        const queue = event.features?.[0]?.properties?.queue;
        if (queue) {
            setSelected({
                longitude: event.lngLat.lng,
                latitude: event.lngLat.lat,
                queue: String(queue),
            });
        } else {
            setSelected(null);
        }
    };

    const handleClosePopup = () => {
        setSelected(null);
        setHoveredQueue(null);
        if (searchedAddressLabel) {
            setSearchedAddressLabel(null);
            setUserLocation(null);
        }
    };

    const selectedState = selected ? getQueuePowerState(selected.queue, schedules, now) : null;
    const formattedTime = formatTimeUa(now);
    const isSelectedPinned = selected ? pinnedQueue === selected.queue : false;

    const popupBadgeColor = !hasDaySchedule
        ? STATUS_COLORS.unknown
        : selectedState?.isOff
            ? STATUS_COLORS.off
            : STATUS_COLORS.on;

    return (
        <div className={styles.wrapper}>
            {locationError && (
                <div className={styles.locationError} role="alert">
                    <span>{locationError}</span>
                    <button
                        type="button"
                        onClick={() => setLocationError(null)}
                        aria-label="Закрити повідомлення"
                        className={styles.errorCloseBtn}
                    >
                        ✕
                    </button>
                </div>
            )}

            <button
                type="button"
                onClick={handleLocateMe}
                disabled={locating}
                aria-label="Визначити моє місцезнаходження"
                className={`${styles.locateBtn} ${locating ? styles.locateBtnBusy : ''}`}
            >
                <span aria-hidden="true">{locating ? '⏳' : '📍'}</span>
                <span className={styles.locateLabel}>{locating ? 'Пошук...' : 'Де я зараз'}</span>
            </button>

            <MapLibreMap
                ref={mapRef}
                initialViewState={INITIAL_VIEW}
                minZoom={MAP_ZOOM_RANGE.min}
                maxZoom={MAP_ZOOM_RANGE.max}
                maxBounds={MAP_BOUNDS}
                touchPitch={false}
                pitchWithRotate={false}
                style={{ width: '100%', height: '100%' }}
                mapStyle={mapStyle}
                cursor={hoveredQueue ? 'pointer' : 'grab'}
                interactiveLayerIds={['queue-sections-fill']}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                onClick={handleMapClick}
            >
                <NavigationControl position="bottom-right" showCompass={false} />

                {sections && (
                    <Source id="queue-sections" type="geojson" data={sections}>
                        <Layer {...glowLayer} />
                        <Layer {...fillLayer} />
                        <Layer {...lineLayer} />
                        <Layer {...labelLayer} />
                    </Source>
                )}

                <Source id="oblast-mask" type="geojson" data={oblastMask}>
                    <Layer
                        id="oblast-outside-dim"
                        type="fill"
                        paint={{
                            'fill-color': isLightBase ? '#cbd5e1' : '#020617',
                            'fill-opacity': isLightBase ? 0.55 : 0.68,
                        }}
                    />
                </Source>

                <Source id="oblast-border" type="geojson" data={oblastBoundary}>
                    <Layer
                        id="oblast-border-glow"
                        type="line"
                        paint={{
                            'line-color': isLightBase ? '#0284c7' : '#38bdf8',
                            'line-width': 4,
                            'line-blur': 4,
                            'line-opacity': 0.35,
                        }}
                    />
                    <Layer
                        id="oblast-border-line"
                        type="line"
                        paint={{
                            'line-color': isLightBase ? '#0284c7' : '#38bdf8',
                            'line-width': 1.75,
                            'line-opacity': 0.9,
                        }}
                    />
                </Source>

                {userLocation && (
                    <Marker longitude={userLocation.longitude} latitude={userLocation.latitude} anchor="center">
                        <div className={styles.userMarker}>
                            <div className={styles.userPulse} />
                        </div>
                    </Marker>
                )}

                {selected && selectedState && (
                    <Popup
                        longitude={selected.longitude}
                        latitude={selected.latitude}
                        anchor="bottom"
                        offset={14}
                        maxWidth="min(310px, calc(100vw - 24px))"
                        closeOnClick={false}
                        onClose={handleClosePopup}
                    >
                        <div className={styles.popupBody}>
                            {searchedAddressLabel && (
                                <div className={styles.addressLabel}>📍 {searchedAddressLabel}</div>
                            )}

                            <div className={styles.popupHeader}>
                                <div className={styles.popupTitleGroup}>
                  <span
                      className={styles.badge}
                      style={{ backgroundColor: popupBadgeColor }}
                  />
                                    <span className={styles.queueTitle}>Черга {selected.queue}</span>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => onTogglePinQueue(selected.queue)}
                                    className={`${styles.pinBtn} ${isSelectedPinned ? styles.pinBtnActive : ''}`}
                                >
                                    {isSelectedPinned ? '⭐ Моя' : '☆ Зберегти'}
                                </button>
                            </div>

                            <div className={styles.statusLine}>
                                {!hasDaySchedule
                                    ? '⚪ Немає даних графіка на обрану дату'
                                    : selectedState.isOff
                                        ? `🔴 О ${formattedTime} без світла (${selectedState.currentSlot?.shutdownHours})`
                                        : selectedState.nextSlot
                                            ? `🟢 Світло є • наступне о ${selectedState.nextSlot.from}`
                                            : '🟢 Світло є до кінця доби'}
                            </div>

                            {selectedState.todaySlots.length > 0 && (
                                <div className={styles.slotsSection}>
                                    <div className={styles.slotsTitle}>Графік на обрану дату:</div>
                                    <div className={styles.slotsList}>
                                        {selectedState.todaySlots.map((slot) => {
                                            const isCurrent = slot === selectedState.currentSlot;
                                            return (
                                                <span
                                                    key={`${slot.from}-${slot.to}`}
                                                    className={`${styles.slotTag} ${
                                                        isCurrent ? styles.slotTagCurrent : ''
                                                    }`}
                                                >
                          {slot.shutdownHours}
                        </span>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </Popup>
                )}
            </MapLibreMap>
        </div>
    );
}