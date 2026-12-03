import { useEffect, useState } from 'react';
import { STATUS_COLORS } from '../../constants/map';
import type { SchedulesMap } from '../../types/schedule';
import { formatDurationUa } from '../../utils/dateTime';
import { getQueueCountdown, getScheduleFreshness } from '../../utils/schedule';
import styles from './PinnedQueueWidget.module.css';

interface PinnedQueueWidgetProps {
  pinnedQueue: string | null;
  schedules: SchedulesMap;
  isLoading: boolean;
  isFocused: boolean;
  onFocusQueue: (queue: string) => void;
  onUnpin: () => void;
}

export function PinnedQueueWidget({
  pinnedQueue,
  schedules,
  isLoading,
  isFocused,
  onFocusQueue,
  onUnpin,
}: PinnedQueueWidgetProps) {
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!pinnedQueue) return;

    const timer = window.setInterval(() => {
      setLiveNow(new Date());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [pinnedQueue]);

  if (!pinnedQueue) return null;

  const freshness = getScheduleFreshness(schedules, liveNow);
  const countdown = getQueueCountdown(pinnedQueue, schedules, liveNow);
  const indicatorColor = !freshness.hasDaySchedule
    ? STATUS_COLORS.unknown
    : countdown.isOff
      ? STATUS_COLORS.off
      : STATUS_COLORS.on;
  const minutesRemaining =
    countdown.secondsRemaining !== null ? Math.ceil(countdown.secondsRemaining / 60) : null;
  const durationText = formatDurationUa(minutesRemaining);

  const eventText = isLoading
    ? 'Завантаження графіка…'
    : !freshness.hasDaySchedule
      ? 'Немає графіка на сьогодні'
      : countdown.isOff
        ? `Увімкнуть о ${countdown.currentSlot?.to}`
        : countdown.nextSlot
          ? `Вимкнуть о ${countdown.nextSlot.from}`
          : countdown.tomorrowFirstSlot
            ? `Завтра вимкнуть о ${countdown.tomorrowFirstSlot.from}`
            : 'До кінця доби без відключень';

  const statusTitle = !freshness.hasDaySchedule
    ? 'Очікуємо графік'
    : countdown.isOff
      ? 'Немає світла'
      : 'Є світло';

  const hasTimer =
    freshness.hasDaySchedule &&
    countdown.secondsRemaining !== null &&
    countdown.secondsRemaining > 0;

  return (
    <aside
      className={`${styles.widget} ${isFocused ? styles.widgetFocused : ''}`}
      aria-label={`Закріплена черга ${pinnedQueue}`}
    >
      <div className={styles.topRow}>
        <button
          type="button"
          onClick={() => onFocusQueue(pinnedQueue)}
          title="Підсвітити мою чергу на карті та таймлайні"
          className={styles.focusBtn}
        >
          <span
            className={styles.indicator}
            style={{
              backgroundColor: indicatorColor,
              boxShadow: `0 0 10px ${indicatorColor}`,
            }}
          />
          <div className={styles.infoBlock}>
            <div className={styles.title}>
              ⭐ Моя черга {pinnedQueue} • {statusTitle}
            </div>
            <div className={styles.subtitle}>
              {eventText}
              {durationText && !hasTimer ? ` (через ${durationText})` : ''}
            </div>
          </div>
        </button>

        {hasTimer && (
          <div
            className={`${styles.countdownBadge} ${
              countdown.isOff ? styles.countdownOff : styles.countdownOn
            }`}
            title={durationText ? `Залишилось ${durationText}` : undefined}
          >
            {countdown.formattedCountdown}
          </div>
        )}

        <button
          type="button"
          onClick={onUnpin}
          title="Відкріпити чергу"
          aria-label="Відкріпити мою чергу"
          className={styles.unpinBtn}
        >
          ✕
        </button>
      </div>

      {hasTimer && (
        <div className={styles.progressTrack} aria-hidden="true">
          <div
            className={styles.progressFill}
            style={{
              width: `${countdown.progressPct.toFixed(1)}%`,
              backgroundColor: indicatorColor,
            }}
          />
        </div>
      )}
    </aside>
  );
}
