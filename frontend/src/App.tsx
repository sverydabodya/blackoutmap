import { lazy, Suspense, useMemo, useState } from 'react';
import styles from './App.module.css';
import { HeaderBar } from './components/HeaderBar/HeaderBar';
import { PinnedQueueWidget } from './components/PinnedQueueWidget/PinnedQueueWidget';
import { QueueLegend } from './components/QueueLegend/QueueLegend';
import { TimeScrubber } from './components/TimeScrubber/TimeScrubber';
import { TOMORROW_DEFAULT_MINUTES } from './constants/map';
import {
  BASE_MAP_STORAGE_KEY,
  COLOR_MODE_STORAGE_KEY,
  TIMELINE_SCOPE_STORAGE_KEY,
} from './constants/storage';
import { useBlackoutData } from './hooks/useBlackoutData';
import { useCurrentTime } from './hooks/useCurrentTime';
import { usePersistedState } from './hooks/usePersistedState';
import { usePinnedQueue } from './hooks/usePinnedQueue';
import type { BaseMapType, LocationSearchResult, MapColorMode } from './types/map';
import type { DayOffset, TimelineScope } from './types/schedule';
import { buildDateWithOffsetAndMinutes, formatDateUa } from './utils/dateTime';
import {
  getOffQueues,
  getScheduleFreshness,
  hasTomorrowSchedule,
} from './utils/schedule';

const BlackoutMap = lazy(() =>
    import('./components/BlackoutMap/BlackoutMap').then((mod) => ({
      default: mod.BlackoutMap,
    })),
);

const ScheduleMatrixModal = lazy(() =>
    import('./components/ScheduleMatrixModal/ScheduleMatrixModal').then((mod) => ({
      default: mod.ScheduleMatrixModal,
    })),
);

const VALID_BASE_MAPS = new Set<string>(['dark', 'light', 'satellite']);
const VALID_COLOR_MODES = new Set<string>(['status', 'queues']);
const VALID_TIMELINE_SCOPES = new Set<string>(['focus', 'all']);

function isBaseMapType(value: string): value is BaseMapType {
  return VALID_BASE_MAPS.has(value);
}

function isMapColorMode(value: string): value is MapColorMode {
  return VALID_COLOR_MODES.has(value);
}

function isTimelineScope(value: string): value is TimelineScope {
  return VALID_TIMELINE_SCOPES.has(value);
}

export function App() {
  const { sections, schedules, isLoading, error, reload } = useBlackoutData();
  const [realNow, refreshNow] = useCurrentTime();
  const { pinnedQueue, togglePinQueue, unpinQueue } = usePinnedQueue();

  const [colorMode, setColorMode] = usePersistedState<MapColorMode>(
      COLOR_MODE_STORAGE_KEY,
      'status',
      isMapColorMode,
  );
  const [baseMap, setBaseMap] = usePersistedState<BaseMapType>(
      BASE_MAP_STORAGE_KEY,
      'dark',
      isBaseMapType,
  );
  const [timelineScope, setTimelineScope] = usePersistedState<TimelineScope>(
      TIMELINE_SCOPE_STORAGE_KEY,
      'focus',
      isTimelineScope,
  );

  const [activeQueue, setActiveQueue] = useState<string | null>(null);
  const [customMinutes, setCustomMinutes] = useState<number | null>(null);
  const [dayOffset, setDayOffset] = useState<DayOffset>(0);
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [mobileLegendOpen, setMobileLegendOpen] = useState(false);
  const [searchedLocation, setSearchedLocation] = useState<{
    item: LocationSearchResult;
    timestamp: number;
  } | null>(null);

  const isDarkUI = baseMap !== 'light';
  const isLive = customMinutes === null && dayOffset === 0;
  const timelineFocusQueue = activeQueue ?? pinnedQueue;

  const activeDate = useMemo(
      () => buildDateWithOffsetAndMinutes(realNow, dayOffset, customMinutes),
      [realNow, dayOffset, customMinutes],
  );

  const freshness = useMemo(
      () => getScheduleFreshness(schedules, activeDate),
      [schedules, activeDate],
  );

  const offQueues = useMemo(
      () => getOffQueues(schedules, activeDate),
      [schedules, activeDate],
  );

  const tomorrowAvailable = useMemo(
      () => hasTomorrowSchedule(schedules, realNow),
      [schedules, realNow],
  );

  const handleScrubMinutes = (minutes: number) => {
    setCustomMinutes(minutes);
    if (colorMode !== 'status') {
      setColorMode('status');
    }
  };

  const handleSelectLocation = (item: LocationSearchResult) => {
    setSearchedLocation({ item, timestamp: Date.now() });
    if (colorMode !== 'status') {
      setColorMode('status');
    }
  };

  const handleChangeDay = (offset: DayOffset) => {
    setDayOffset(offset);
    if (offset === 1 && customMinutes === null) {
      setCustomMinutes(TOMORROW_DEFAULT_MINUTES);
    }
    if (colorMode !== 'status') {
      setColorMode('status');
    }
  };

  const handleResetLive = () => {
    setCustomMinutes(null);
    setDayOffset(0);
    refreshNow();
  };

  const handleSelectQueue = (queue: string | null) => {
    setActiveQueue(queue);
    if (queue !== null) {
      setTimelineScope('focus');
    }
  };

  const handleToggleFocusPinned = (queue: string) => {
    setActiveQueue((prev) => {
      const next = prev === queue ? null : queue;
      if (next !== null) {
        setTimelineScope('focus');
      }
      return next;
    });
  };

  const handleSelectTimeAndQueue = (queue: string, minutes: number) => {
    setActiveQueue(queue);
    setTimelineScope('focus');
    handleScrubMinutes(minutes);
  };

  return (
      <div className={`${styles.root} ${isDarkUI ? 'theme-dark' : 'theme-light'}`}>
        <Suspense fallback={<div className={styles.mapFallback} />}>
          <BlackoutMap
              baseMap={baseMap}
              sections={sections}
              schedules={schedules}
              hasDaySchedule={freshness.hasDaySchedule}
              activeQueue={activeQueue}
              colorMode={colorMode}
              offQueues={offQueues}
              now={activeDate}
              pinnedQueue={pinnedQueue}
              searchedLocation={searchedLocation}
              onTogglePinQueue={togglePinQueue}
          />
        </Suspense>

        <div className={styles.hud}>
          <div className={styles.topArea}>
            <HeaderBar
                baseMap={baseMap}
                colorMode={colorMode}
                offCount={offQueues.size}
                now={activeDate}
                isLoading={isLoading}
                freshness={freshness}
                onChangeBaseMap={setBaseMap}
                onChangeMode={setColorMode}
                onOpenMatrix={() => setMatrixOpen(true)}
                onSelectLocation={handleSelectLocation}
            />

            <div className={styles.topWidgetsRow}>
              <PinnedQueueWidget
                  pinnedQueue={pinnedQueue}
                  schedules={schedules}
                  isLoading={isLoading}
                  isFocused={pinnedQueue !== null && activeQueue === pinnedQueue}
                  onFocusQueue={handleToggleFocusPinned}
                  onUnpin={unpinQueue}
              />

              <button
                  type="button"
                  onClick={() => setMobileLegendOpen((prev) => !prev)}
                  aria-expanded={mobileLegendOpen}
                  className={`${styles.mobileLegendToggle} ${
                      mobileLegendOpen ? styles.mobileLegendToggleActive : ''
                  }`}
              >
                <span>{mobileLegendOpen ? '✕ Сховати черги' : '🎨 Черги'}</span>
                {activeQueue && <span className={styles.activeQueueChip}>{activeQueue}</span>}
              </button>

              {isLoading && (
                  <div className={styles.statusPill} role="status" aria-live="polite">
                    <span className={styles.spinner} aria-hidden="true" />
                    <span>Завантаження графіків…</span>
                  </div>
              )}

              {!isLoading && !error && !freshness.hasDaySchedule && (
                  <div className={styles.emptyPill} role="status">
                    <span>Графік на {formatDateUa(activeDate)} ще не опубліковано</span>
                  </div>
              )}

              {error && (
                  <div className={styles.errorBanner} role="alert">
                    <span>{error}</span>
                    <button type="button" onClick={reload} className={styles.retryBtn}>
                      Повторити
                    </button>
                  </div>
              )}
            </div>
          </div>

          <div className={styles.bottomArea}>
            <div
                className={`${styles.legendSlot} ${
                    mobileLegendOpen ? styles.legendSlotMobileOpen : ''
                }`}
            >
              <QueueLegend
                  colorMode={colorMode}
                  activeQueue={activeQueue}
                  pinnedQueue={pinnedQueue}
                  offQueues={offQueues}
                  hasDaySchedule={freshness.hasDaySchedule}
                  onSelectQueue={(q) => {
                    handleSelectQueue(q);
                    setMobileLegendOpen(false);
                  }}
                  onTogglePinQueue={togglePinQueue}
              />
            </div>

            <div className={styles.scrubberSlot}>
              <TimeScrubber
                  selectedDate={activeDate}
                  realNow={realNow}
                  isLive={isLive}
                  hasTomorrow={tomorrowAvailable}
                  hasDaySchedule={freshness.hasDaySchedule}
                  dayOffset={dayOffset}
                  availableFocusQueue={timelineFocusQueue}
                  pinnedQueue={pinnedQueue}
                  timelineScope={timelineScope}
                  offCount={offQueues.size}
                  schedules={schedules}
                  onChangeMinutes={handleScrubMinutes}
                  onChangeDayOffset={handleChangeDay}
                  onChangeTimelineScope={setTimelineScope}
                  onResetLive={handleResetLive}
              />
            </div>

            <div className={styles.rightSpacer} aria-hidden="true" />
          </div>
        </div>

        {matrixOpen && (
            <Suspense fallback={null}>
              <ScheduleMatrixModal
                  open={matrixOpen}
                  schedules={schedules}
                  selectedDate={activeDate}
                  activeQueue={activeQueue}
                  pinnedQueue={pinnedQueue}
                  hasTomorrow={tomorrowAvailable}
                  dayOffset={dayOffset}
                  freshness={freshness}
                  onChangeDayOffset={handleChangeDay}
                  onSelectTimeAndQueue={handleSelectTimeAndQueue}
                  onTogglePinQueue={togglePinQueue}
                  onClose={() => setMatrixOpen(false)}
              />
            </Suspense>
        )}
      </div>
  );
}

export default App;