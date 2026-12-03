import { TIME_STEP_MINUTES, TIMELINE_MAX_MINUTES } from '../constants/map';
import type { DayOffset } from '../types/schedule';

/**
 * Форматує дату у формат "dd.MM.yyyy" згідно з форматом API графіків.
 */
export function formatDateUa(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

/**
 * Форматує час у локальному форматі "HH:mm".
 */
export function formatTimeUa(date: Date): string {
  return date.toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Перетворює рядок часу "HH:mm" у кількість хвилин від початку доби.
 * Для кінця слота "00:00" трактується як 1440 (24:00).
 */
export function timeToMinutes(timeStr: string, isEnd = false): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  if (isEnd && hours === 0 && minutes === 0) {
    return 24 * 60;
  }
  return hours * 60 + minutes;
}

/**
 * Форматує тривалість у хвилинах у читабельний український текст.
 */
export function formatDurationUa(totalMinutes: number | null): string {
  if (totalMinutes === null || totalMinutes <= 0) {
    return '';
  }

  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;

  if (hours === 0) return `${mins} хв`;
  if (mins === 0) return `${hours} год`;
  return `${hours} год ${mins} хв`;
}

/**
 * Форматує загальну кількість годин (у хвилинах) коротко для таблиці (напр., "4.5 год" або "6 год").
 */
export function formatHoursShortUa(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0 год';
  const hours = totalMinutes / 60;
  const formatted = Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
  return `${formatted} год`;
}

/**
 * Форматує зворотний відлік у секундах у формат "HH:MM:SS".
 */
export function formatCountdownSeconds(totalSeconds: number | null): string {
  if (totalSeconds === null || totalSeconds <= 0) {
    return '00:00:00';
  }

  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  return [hours, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

/**
 * Повертає кількість секунд, що минули від початку поточної доби.
 */
export function getSecondsOfDay(date: Date): number {
  return date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
}

/**
 * Округлює кількість хвилин до кроку таймлайну в межах доби.
 */
export function snapMinutesToStep(totalMinutes: number): number {
  const snapped = Math.floor(totalMinutes / TIME_STEP_MINUTES) * TIME_STEP_MINUTES;
  return Math.max(0, Math.min(TIMELINE_MAX_MINUTES, snapped));
}

/**
 * Створює об'єкт Date на основі базової дати, зміщення дня та обраних хвилин.
 */
export function buildDateWithOffsetAndMinutes(
  baseDate: Date,
  dayOffset: DayOffset,
  customMinutes: number | null,
): Date {
  const result = new Date(baseDate);
  if (dayOffset === 1) {
    result.setDate(result.getDate() + 1);
  }
  if (customMinutes !== null) {
    result.setHours(Math.floor(customMinutes / 60), customMinutes % 60, 0, 0);
  }
  return result;
}
