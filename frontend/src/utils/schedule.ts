import { QUEUE_IDS, STATUS_COLORS, TIMELINE_MAX_MINUTES } from '../constants/map';
import type {
  CurrentPowerState,
  HalfHourStatus,
  HourPowerStatus,
  OutageSlot,
  QueueCountdownInfo,
  ScheduleFreshness,
  SchedulesMap,
  TimelineSegment,
} from '../types/schedule';
import {
  formatCountdownSeconds,
  formatDateUa,
  getSecondsOfDay,
  timeToMinutes,
} from './dateTime';

/**
 * Повертає відсортовані активні (status === 1) слоти відключень черги на конкретну дату.
 */
export function getDayActiveSlots(
  queue: string,
  schedulesMap: SchedulesMap,
  date: Date,
): OutageSlot[] {
  const days = schedulesMap[queue] ?? [];
  const targetDateStr = formatDateUa(date);
  const daySchedule = days.find((d) => d.eventDate === targetDateStr);

  return (daySchedule?.queues?.[queue] ?? [])
    .filter((slot) => slot.status === 1)
    .sort((a, b) => timeToMinutes(a.from) - timeToMinutes(b.from));
}

/**
 * Обчислює загальну тривалість відключень у хвилинах за переліком слотів.
 */
export function getTotalOutageMinutes(slots: OutageSlot[]): number {
  return slots.reduce(
    (sum, slot) => sum + Math.max(0, timeToMinutes(slot.to, true) - timeToMinutes(slot.from, false)),
    0,
  );
}

/**
 * Обчислює стан електропостачання для черги на заданий момент часу.
 */
export function getQueuePowerState(
  queue: string,
  schedulesMap: SchedulesMap,
  now: Date = new Date(),
): CurrentPowerState {
  const todaySlots = getDayActiveSlots(queue, schedulesMap, now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  let currentSlot: OutageSlot | null = null;
  let nextSlot: OutageSlot | null = null;

  for (const slot of todaySlots) {
    const startMin = timeToMinutes(slot.from, false);
    const endMin = timeToMinutes(slot.to, true);

    if (nowMinutes >= startMin && nowMinutes < endMin) {
      currentSlot = slot;
    } else if (startMin > nowMinutes && !nextSlot) {
      nextSlot = slot;
    }
  }

  let minutesRemaining: number | null = null;
  if (currentSlot) {
    minutesRemaining = timeToMinutes(currentSlot.to, true) - nowMinutes;
  } else if (nextSlot) {
    minutesRemaining = timeToMinutes(nextSlot.from, false) - nowMinutes;
  }

  return {
    isOff: currentSlot !== null,
    currentSlot,
    nextSlot,
    todaySlots,
    minutesRemaining,
  };
}

/**
 * Обчислює детальний зворотний відлік у секундах та прогрес інтервалу для закріпленої черги.
 */
export function getQueueCountdown(
  queue: string,
  schedulesMap: SchedulesMap,
  now: Date = new Date(),
): QueueCountdownInfo {
  const todaySlots = getDayActiveSlots(queue, schedulesMap, now);
  const nowSeconds = getSecondsOfDay(now);
  const nowMinutes = nowSeconds / 60;

  let currentSlot: OutageSlot | null = null;
  let prevSlot: OutageSlot | null = null;
  let nextSlot: OutageSlot | null = null;

  for (const slot of todaySlots) {
    const startMin = timeToMinutes(slot.from, false);
    const endMin = timeToMinutes(slot.to, true);

    if (nowMinutes >= startMin && nowMinutes < endMin) {
      currentSlot = slot;
    } else if (endMin <= nowMinutes) {
      prevSlot = slot;
    } else if (startMin > nowMinutes && !nextSlot) {
      nextSlot = slot;
    }
  }

  let secondsRemaining: number | null = null;
  let progressPct = 0;

  if (currentSlot) {
    const startSec = timeToMinutes(currentSlot.from, false) * 60;
    const endSec = timeToMinutes(currentSlot.to, true) * 60;
    const totalSec = Math.max(1, endSec - startSec);
    secondsRemaining = Math.max(0, endSec - nowSeconds);
    progressPct = Math.min(100, Math.max(0, ((nowSeconds - startSec) / totalSec) * 100));
  } else if (nextSlot) {
    const windowStartSec = prevSlot ? timeToMinutes(prevSlot.to, true) * 60 : 0;
    const windowEndSec = timeToMinutes(nextSlot.from, false) * 60;
    const totalSec = Math.max(1, windowEndSec - windowStartSec);
    secondsRemaining = Math.max(0, windowEndSec - nowSeconds);
    progressPct = Math.min(100, Math.max(0, ((nowSeconds - windowStartSec) / totalSec) * 100));
  }

  let tomorrowFirstSlot: OutageSlot | null = null;
  if (!currentSlot && !nextSlot) {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowSlots = getDayActiveSlots(queue, schedulesMap, tomorrow);
    tomorrowFirstSlot = tomorrowSlots[0] ?? null;

    if (tomorrowFirstSlot) {
      const tomorrowStartSec = 24 * 3600 + timeToMinutes(tomorrowFirstSlot.from, false) * 60;
      const windowStartSec = prevSlot ? timeToMinutes(prevSlot.to, true) * 60 : 0;
      const totalSec = Math.max(1, tomorrowStartSec - windowStartSec);
      secondsRemaining = Math.max(0, tomorrowStartSec - nowSeconds);
      progressPct = Math.min(100, Math.max(0, ((nowSeconds - windowStartSec) / totalSec) * 100));
    }
  }

  return {
    isOff: currentSlot !== null,
    currentSlot,
    nextSlot,
    tomorrowFirstSlot,
    secondsRemaining,
    formattedCountdown: formatCountdownSeconds(secondsRemaining),
    progressPct,
  };
}

/**
 * Визначає статус черги протягом конкретної години (0..23) з точністю до 30 хв.
 */
export function getQueueHourHalfStatus(slots: OutageSlot[], hour: number): HalfHourStatus {
  const hStart = hour * 60;
  const hMid = hStart + 30;
  const hEnd = hStart + 60;

  let firstHalfOffMin = 0;
  let secondHalfOffMin = 0;

  for (const slot of slots) {
    const sStart = timeToMinutes(slot.from, false);
    const sEnd = timeToMinutes(slot.to, true);
    firstHalfOffMin += Math.max(0, Math.min(hMid, sEnd) - Math.max(hStart, sStart));
    secondHalfOffMin += Math.max(0, Math.min(hEnd, sEnd) - Math.max(hMid, sStart));
  }

  const firstHalfOff = firstHalfOffMin >= 15;
  const secondHalfOff = secondHalfOffMin >= 15;
  const status: HourPowerStatus =
    firstHalfOff && secondHalfOff
      ? 'off'
      : firstHalfOff || secondHalfOff
        ? 'partial'
        : 'on';

  return { firstHalfOff, secondHalfOff, status };
}

/**
 * Повертає множину черг, у яких на обраний момент часу немає світла.
 */
export function getOffQueues(schedulesMap: SchedulesMap, date: Date): Set<string> {
  const offSet = new Set<string>();
  for (const queue of QUEUE_IDS) {
    if (getQueuePowerState(queue, schedulesMap, date).isOff) {
      offSet.add(queue);
    }
  }
  return offSet;
}

/**
 * Повертає кількість вимкнених черг для кожної години доби (0..23).
 */
export function getHourlyOffQueueCounts(
  queueSlotsMap: Map<string, OutageSlot[]>,
): number[] {
  return Array.from({ length: 24 }, (_, hour) => {
    let count = 0;
    for (const queue of QUEUE_IDS) {
      const slots = queueSlotsMap.get(queue) ?? [];
      if (getQueueHourHalfStatus(slots, hour).status !== 'on') {
        count += 1;
      }
    }
    return count;
  });
}

/**
 * Повертає метадані актуальності графіка (час створення та затвердження) на вказану дату.
 */
export function getScheduleFreshness(
  schedulesMap: SchedulesMap,
  date: Date,
): ScheduleFreshness {
  const targetDateStr = formatDateUa(date);

  for (const days of Object.values(schedulesMap)) {
    const match = days.find(
      (day) =>
        day.eventDate === targetDateStr &&
        Boolean(day.queues) &&
        Object.keys(day.queues).length > 0,
    );
    if (match) {
      return {
        hasDaySchedule: true,
        createdAt: match.createdAt || null,
        scheduleApprovedSince: match.scheduleApprovedSince || null,
      };
    }
  }

  return {
    hasDaySchedule: false,
    createdAt: null,
    scheduleApprovedSince: null,
  };
}

/**
 * Перевіряє, чи опублікований графік на наступний день.
 */
export function hasTomorrowSchedule(
  schedulesMap: SchedulesMap,
  baseNow: Date = new Date(),
): boolean {
  const tomorrow = new Date(baseNow);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return getScheduleFreshness(schedulesMap, tomorrow).hasDaySchedule;
}

/**
 * Повертає масив позиціонованих сегментів відключень (у % від ширини таймлайну) для конкретної черги.
 */
export function getTimelineOutageSegments(
  queue: string | null,
  schedulesMap: SchedulesMap,
  date: Date,
): TimelineSegment[] {
  if (!queue) return [];

  const todaySlots = getDayActiveSlots(queue, schedulesMap, date);
  const segments: TimelineSegment[] = [];

  for (const slot of todaySlots) {
    const startMin = Math.max(0, Math.min(TIMELINE_MAX_MINUTES, timeToMinutes(slot.from, false)));
    const endMin = Math.max(0, Math.min(TIMELINE_MAX_MINUTES, timeToMinutes(slot.to, true)));

    if (endMin > startMin) {
      segments.push({
        startMin,
        endMin,
        leftPct: (startMin / TIMELINE_MAX_MINUTES) * 100,
        widthPct: ((endMin - startMin) / TIMELINE_MAX_MINUTES) * 100,
        label: slot.shutdownHours,
        slot,
      });
    }
  }

  return segments;
}

/**
 * Генерує теплову карту завантаженості відключень по всіх 12 чергах (коли конкретну чергу не обрано).
 */
export function buildAggregateTimelineGradient(
  schedulesMap: SchedulesMap,
  date: Date,
): string {
  const queueSlots = QUEUE_IDS.map((queue) => getDayActiveSlots(queue, schedulesMap, date));
  const hasAnyData = Object.keys(schedulesMap).length > 0;
  if (!hasAnyData) {
    return 'rgba(148, 163, 184, 0.3)';
  }

  const bucketSize = 30;
  const stops: string[] = [];

  for (let min = 0; min <= TIMELINE_MAX_MINUTES; min += bucketSize) {
    const checkMin = min + 15;
    let offCount = 0;

    for (const slots of queueSlots) {
      const isOff = slots.some((slot) => {
        const start = timeToMinutes(slot.from, false);
        const end = timeToMinutes(slot.to, true);
        return checkMin >= start && checkMin < end;
      });
      if (isOff) offCount += 1;
    }

    const ratio = offCount / QUEUE_IDS.length;
    let color: string;
    if (offCount === 0) {
      color = STATUS_COLORS.on;
    } else if (ratio <= 0.35) {
      color = '#eab308';
    } else if (ratio <= 0.65) {
      color = '#f97316';
    } else {
      color = STATUS_COLORS.off;
    }

    const pct = ((min / TIMELINE_MAX_MINUTES) * 100).toFixed(1);
    stops.push(`${color} ${pct}%`);
  }

  return `linear-gradient(90deg, ${stops.join(', ')})`;
}
