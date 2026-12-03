import { useMemo } from 'react';
import { QUEUE_IDS, TIME_STEP_MINUTES, TIMELINE_MAX_MINUTES } from '../../constants/map';
import type { DayOffset, SchedulesMap, TimelineScope } from '../../types/schedule';
import { formatHoursShortUa, formatTimeUa, snapMinutesToStep } from '../../utils/dateTime';
import {
  buildAggregateTimelineGradient,
  getDayActiveSlots,
  getTimelineOutageSegments,
  getTotalOutageMinutes,
} from '../../utils/schedule';
import { DaySwitcher } from '../DaySwitcher/DaySwitcher';
import styles from './TimeScrubber.module.css';

interface TimeScrubberProps {
  selectedDate: Date;
  realNow: Date;
  isLive: boolean;
  hasTomorrow: boolean;
  hasDaySchedule: boolean;
  dayOffset: DayOffset;
  availableFocusQueue: string | null;
  pinnedQueue: string | null;
  timelineScope: TimelineScope;
  offCount: number;
  schedules: SchedulesMap;
  onChangeMinutes: (minutes: number) => void;
  onChangeDayOffset: (offset: DayOffset) => void;
  onChangeTimelineScope: (scope: TimelineScope) => void;
  onResetLive: () => void;
}

const TICKS = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '23:45'];

export function TimeScrubber({
                               selectedDate,
                               realNow,
                               isLive,
                               hasTomorrow,
                               hasDaySchedule,
                               dayOffset,
                               availableFocusQueue,
                               pinnedQueue,
                               timelineScope,
                               offCount,
                               schedules,
                               onChangeMinutes,
                               onChangeDayOffset,
                               onChangeTimelineScope,
                               onResetLive,
                             }: TimeScrubberProps) {
  const effectiveFocusQueue = timelineScope === 'focus' ? availableFocusQueue : null;

  const currentMinutes = selectedDate.getHours() * 60 + selectedDate.getMinutes();
  const formattedTime = formatTimeUa(selectedDate);
  const sliderValue = snapMinutesToStep(currentMinutes);

  const realNowMinutes = realNow.getHours() * 60 + realNow.getMinutes();
  const realNowPct = Math.min(100, Math.max(0, (realNowMinutes / TIMELINE_MAX_MINUTES) * 100));

  const focusSlots = useMemo(
      () =>
          effectiveFocusQueue
              ? getDayActiveSlots(effectiveFocusQueue, schedules, selectedDate)
              : [],
      [effectiveFocusQueue, schedules, selectedDate],
  );

  const outageSegments = useMemo(
      () => getTimelineOutageSegments(effectiveFocusQueue, schedules, selectedDate),
      [effectiveFocusQueue, schedules, selectedDate],
  );

  const aggregateGradient = useMemo(
      () =>
          !effectiveFocusQueue && hasDaySchedule
              ? buildAggregateTimelineGradient(schedules, selectedDate)
              : null,
      [effectiveFocusQueue, hasDaySchedule, schedules, selectedDate],
  );

  const totalOutageMinutes = useMemo(() => getTotalOutageMinutes(focusSlots), [focusSlots]);

  const queueButtonLabel =
      availableFocusQueue === pinnedQueue
          ? `⭐ ${availableFocusQueue}`
          : `Черга ${availableFocusQueue}`;

  return (
      <section className={styles.container} aria-label="Смуга вибору часу">
        <div className={styles.topRow}>
          <div className={styles.timeDisplay}>
            <span className={styles.timeValue}>{formattedTime}</span>
            {isLive ? (
                <span className={styles.liveBadge}>● Зараз</span>
            ) : (
                <span className={styles.previewBadge}>
              {dayOffset === 1 ? 'Завтра' : 'Перегляд'}
            </span>
            )}
            {!hasDaySchedule ? (
                <span className={styles.queueTag}>• Немає даних</span>
            ) : effectiveFocusQueue ? (
                <span className={styles.queueTag}>
              • Черга {effectiveFocusQueue}
                  {totalOutageMinutes > 0
                      ? ` (${formatHoursShortUa(totalOutageMinutes)})`
                      : ' (без відкл.)'}
            </span>
            ) : (
                <span className={styles.queueTag}>
              • Вимкнено {offCount}/{QUEUE_IDS.length} черг
            </span>
            )}
          </div>

          <div className={styles.controls}>
            {availableFocusQueue && (
                <div
                    className={styles.scopeGroup}
                    role="group"
                    aria-label="Режим шкали часу: вибрана черга або всі черги"
                >
                  <button
                      type="button"
                      onClick={() => onChangeTimelineScope('focus')}
                      aria-pressed={timelineScope === 'focus'}
                      className={`${styles.scopeBtn} ${
                          timelineScope === 'focus' ? styles.scopeBtnActive : ''
                      }`}
                      title={`Показати таймлайн лише для черги ${availableFocusQueue}`}
                  >
                    {queueButtonLabel}
                  </button>
                  <button
                      type="button"
                      onClick={() => onChangeTimelineScope('all')}
                      aria-pressed={timelineScope === 'all'}
                      className={`${styles.scopeBtn} ${
                          timelineScope === 'all' ? styles.scopeBtnActive : ''
                      }`}
                      title="Показати загальний таймлайн для всіх 12 черг"
                  >
                    Усі
                  </button>
                </div>
            )}

            {hasTomorrow && (
                <DaySwitcher dayOffset={dayOffset} onChange={onChangeDayOffset} size="sm" />
            )}

            {!isLive && (
                <button type="button" onClick={onResetLive} className={styles.nowBtn}>
                  На зараз
                </button>
            )}
          </div>
        </div>

        <div className={styles.trackWrapper}>
          <div
              className={`${styles.trackBase} ${
                  effectiveFocusQueue && hasDaySchedule ? styles.trackFocus : ''
              }`}
              style={
                !effectiveFocusQueue && aggregateGradient
                    ? { background: aggregateGradient }
                    : undefined
              }
              aria-hidden="true"
          >
            {effectiveFocusQueue &&
                hasDaySchedule &&
                outageSegments.map((segment) => {
                  const isInside =
                      currentMinutes >= segment.startMin && currentMinutes < segment.endMin;
                  return (
                      <div
                          key={`${segment.startMin}-${segment.endMin}`}
                          className={`${styles.outageSegment} ${
                              isInside ? styles.outageSegmentActive : ''
                          }`}
                          style={{
                            left: `${segment.leftPct.toFixed(2)}%`,
                            width: `${segment.widthPct.toFixed(2)}%`,
                          }}
                      />
                  );
                })}

            {dayOffset === 0 && (
                <div
                    className={styles.nowNeedle}
                    style={{ left: `${realNowPct.toFixed(2)}%` }}
                    title={`Зараз ${formatTimeUa(realNow)}`}
                />
            )}
          </div>

          <input
              type="range"
              min={0}
              max={TIMELINE_MAX_MINUTES}
              step={TIME_STEP_MINUTES}
              value={sliderValue}
              onChange={(e) => onChangeMinutes(Number(e.target.value))}
              className={styles.slider}
              aria-label="Вибір часу доби"
          />
        </div>

        {effectiveFocusQueue && outageSegments.length > 0 && (
            <div className={styles.slotsStrip} aria-label="Інтервали відключень">
              {outageSegments.map((segment) => {
                const isActive =
                    currentMinutes >= segment.startMin && currentMinutes < segment.endMin;
                return (
                    <button
                        key={`pill-${segment.startMin}-${segment.endMin}`}
                        type="button"
                        onClick={() => onChangeMinutes(snapMinutesToStep(segment.startMin))}
                        className={`${styles.slotPill} ${isActive ? styles.slotPillActive : ''}`}
                        title={`Перейти на початок відключення (${segment.label})`}
                    >
                      {segment.label}
                    </button>
                );
              })}
            </div>
        )}

        <div className={styles.ticks} aria-hidden="true">
          {TICKS.map((tick) => (
              <span key={tick}>{tick}</span>
          ))}
        </div>
      </section>
  );
}