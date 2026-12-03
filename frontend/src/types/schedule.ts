export interface OutageSlot {
  shutdownHours: string;
  from: string;
  to: string;
  status: number;
}

export interface DaySchedule {
  eventDate: string; // Формат "dd.MM.yyyy"
  queues: Record<string, OutageSlot[]>;
  createdAt: string;
  scheduleApprovedSince: string;
}

export type SchedulesMap = Record<string, DaySchedule[]>;

export interface CurrentPowerState {
  isOff: boolean;
  currentSlot: OutageSlot | null;
  nextSlot: OutageSlot | null;
  todaySlots: OutageSlot[];
  minutesRemaining: number | null;
}

export type HourPowerStatus = 'on' | 'off' | 'partial';

export interface HalfHourStatus {
  firstHalfOff: boolean;
  secondHalfOff: boolean;
  status: HourPowerStatus;
}

export interface TimelineSegment {
  startMin: number;
  endMin: number;
  leftPct: number;
  widthPct: number;
  label: string;
  slot: OutageSlot;
}

export interface QueueCountdownInfo {
  isOff: boolean;
  currentSlot: OutageSlot | null;
  nextSlot: OutageSlot | null;
  tomorrowFirstSlot: OutageSlot | null;
  secondsRemaining: number | null;
  formattedCountdown: string;
  progressPct: number;
}

export interface ScheduleFreshness {
  hasDaySchedule: boolean;
  createdAt: string | null;
  scheduleApprovedSince: string | null;
}

export type DayOffset = 0 | 1;

export type TimelineScope = 'focus' | 'all';
