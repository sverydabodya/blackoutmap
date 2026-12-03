import { useEffect, useId, useMemo } from 'react';
import { QUEUE_IDS } from '../../constants/map';
import type { DayOffset, ScheduleFreshness, SchedulesMap } from '../../types/schedule';
import { formatDateUa, formatHoursShortUa } from '../../utils/dateTime';
import {
  getDayActiveSlots,
  getHourlyOffQueueCounts,
  getQueueHourHalfStatus,
  getTotalOutageMinutes,
} from '../../utils/schedule';
import { DaySwitcher } from '../DaySwitcher/DaySwitcher';
import styles from './ScheduleMatrixModal.module.css';

interface ScheduleMatrixModalProps {
  open: boolean;
  schedules: SchedulesMap;
  selectedDate: Date;
  activeQueue: string | null;
  pinnedQueue: string | null;
  hasTomorrow: boolean;
  dayOffset: DayOffset;
  freshness: ScheduleFreshness;
  onChangeDayOffset: (offset: DayOffset) => void;
  onSelectTimeAndQueue: (queue: string, minutes: number) => void;
  onTogglePinQueue: (queue: string) => void;
  onClose: () => void;
}

const HOURS = Array.from({ length: 24 }, (_, index) => index);

export function ScheduleMatrixModal({
  open,
  schedules,
  selectedDate,
  activeQueue,
  pinnedQueue,
  hasTomorrow,
  dayOffset,
  freshness,
  onChangeDayOffset,
  onSelectTimeAndQueue,
  onTogglePinQueue,
  onClose,
}: ScheduleMatrixModalProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const queueSlotsMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getDayActiveSlots>>();
    for (const queue of QUEUE_IDS) {
      map.set(queue, getDayActiveSlots(queue, schedules, selectedDate));
    }
    return map;
  }, [schedules, selectedDate]);

  const hourlyOffCounts = useMemo(
    () => getHourlyOffQueueCounts(queueSlotsMap),
    [queueSlotsMap],
  );

  if (!open) return null;

  const dateStr = formatDateUa(selectedDate);
  const activeHour = selectedDate.getHours();

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <div>
            <h2 id={titleId} className={styles.title}>
              Зведена матриця відключень • {dateStr}
            </h2>
            <p className={styles.subtitle}>
              Натисніть на клітинку для перегляду на карті або на зірочку, щоб зберегти свою чергу
            </p>
            {(freshness.scheduleApprovedSince || freshness.createdAt) && (
              <p className={styles.freshnessMeta}>
                {freshness.scheduleApprovedSince && (
                  <span>Затверджено: {freshness.scheduleApprovedSince}</span>
                )}
                {freshness.scheduleApprovedSince && freshness.createdAt && <span> • </span>}
                {freshness.createdAt && <span>Оновлено: {freshness.createdAt}</span>}
              </p>
            )}
          </div>

          <div className={styles.headerActions}>
            {hasTomorrow && (
              <DaySwitcher dayOffset={dayOffset} onChange={onChangeDayOffset} size="md" />
            )}
            <button type="button" onClick={onClose} className={styles.closeBtn}>
              ✕ Закрити
            </button>
          </div>
        </div>

        {!freshness.hasDaySchedule ? (
          <div className={styles.emptyNotice} role="status">
            Графік відключень на {dateStr} ще не опубліковано або відсутні дані.
          </div>
        ) : (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.queueHeaderCell}>Черга</th>
                    {HOURS.map((hour) => (
                      <th
                        key={hour}
                        className={`${styles.hourHeaderCell} ${
                          hour === activeHour ? styles.hourHeaderActive : ''
                        }`}
                      >
                        {String(hour).padStart(2, '0')}
                      </th>
                    ))}
                    <th className={styles.totalHeaderCell}>Всього</th>
                  </tr>
                </thead>
                <tbody>
                  {QUEUE_IDS.map((queue) => {
                    const isPinned = pinnedQueue === queue;
                    const isActive = activeQueue === queue;
                    const daySlots = queueSlotsMap.get(queue) ?? [];
                    const totalOffMin = getTotalOutageMinutes(daySlots);

                    return (
                      <tr key={queue} className={isActive ? styles.activeRow : undefined}>
                        <td
                          className={`${styles.queueNameCell} ${
                            isPinned ? styles.queueNamePinned : ''
                          }`}
                        >
                          <div className={styles.queueLabelWrap}>
                            <button
                              type="button"
                              onClick={() => onTogglePinQueue(queue)}
                              title={isPinned ? 'Відкріпити чергу' : 'Зберегти як мою чергу'}
                              aria-label={
                                isPinned
                                  ? `Відкріпити чергу ${queue}`
                                  : `Зберегти чергу ${queue}`
                              }
                              className={`${styles.pinIconBtn} ${
                                isPinned ? styles.pinIconActive : ''
                              }`}
                            >
                              {isPinned ? '⭐' : '☆'}
                            </button>
                            <span>{queue}</span>
                          </div>
                        </td>

                        {HOURS.map((hour) => {
                          const half = getQueueHourHalfStatus(daySlots, hour);
                          const hourLabel = `${String(hour).padStart(2, '0')}:00`;
                          const statusText =
                            half.status === 'off'
                              ? 'Без світла'
                              : half.status === 'on'
                                ? 'Є світло'
                                : half.firstHalfOff
                                  ? 'Перші 30 хв без світла'
                                  : 'Другі 30 хв без світла';
                          const cellLabel = `Черга ${queue} • ${hourLabel} — ${statusText}`;
                          const targetMinutes =
                            !half.firstHalfOff && half.secondHalfOff
                              ? hour * 60 + 30
                              : hour * 60;

                          return (
                            <td key={hour} className={styles.matrixTd}>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectTimeAndQueue(queue, targetMinutes);
                                  onClose();
                                }}
                                title={cellLabel}
                                aria-label={cellLabel}
                                className={`${styles.cellBtn} ${
                                  hour === activeHour ? styles.cellCurrentHour : ''
                                }`}
                              >
                                <span
                                  className={`${styles.cellHalf} ${
                                    half.firstHalfOff ? styles.halfOff : styles.halfOn
                                  }`}
                                />
                                <span
                                  className={`${styles.cellHalf} ${
                                    half.secondHalfOff ? styles.halfOff : styles.halfOn
                                  }`}
                                />
                              </button>
                            </td>
                          );
                        })}

                        <td className={styles.totalCell}>
                          {formatHoursShortUa(totalOffMin)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td className={styles.summaryLabelCell}>Вимкнено</td>
                    {hourlyOffCounts.map((count, hour) => (
                      <td
                        key={hour}
                        className={`${styles.summaryCountCell} ${
                          count >= 6 ? styles.summaryHigh : count > 0 ? styles.summaryMid : ''
                        }`}
                        title={`О ${String(hour).padStart(2, '0')}:00 відключення у ${count} з ${QUEUE_IDS.length} черг`}
                      >
                        {count}
                      </td>
                    ))}
                    <td className={styles.summaryLabelCell} />
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className={styles.legend}>
              <span className={styles.legendItem}>
                <span className={`${styles.legendSwatch} ${styles.halfOn}`} />
                Є світло
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendSplitSwatch}>
                  <span className={styles.halfOn} />
                  <span className={styles.halfOff} />
                </span>
                Частково (30 хв)
              </span>
              <span className={styles.legendItem}>
                <span className={`${styles.legendSwatch} ${styles.halfOff}`} />
                Без світла
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
