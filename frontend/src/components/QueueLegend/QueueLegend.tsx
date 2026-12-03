import { useState } from 'react';
import { QUEUE_COLORS, QUEUE_IDS, STATUS_COLORS } from '../../constants/map';
import type { MapColorMode } from '../../types/map';
import styles from './QueueLegend.module.css';

interface QueueLegendProps {
  colorMode: MapColorMode;
  activeQueue: string | null;
  pinnedQueue: string | null;
  offQueues: Set<string>;
  hasDaySchedule: boolean;
  onSelectQueue: (queue: string | null) => void;
  onTogglePinQueue: (queue: string) => void;
}

export function QueueLegend({
  colorMode,
  activeQueue,
  pinnedQueue,
  offQueues,
  hasDaySchedule,
  onSelectQueue,
  onTogglePinQueue,
}: QueueLegendProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const isActivePinned = activeQueue !== null && activeQueue === pinnedQueue;

  return (
    <aside className={styles.legend} aria-label="Легенда черг">
      <div className={styles.header}>
        <button
          type="button"
          className={styles.mobileToggleBtn}
          onClick={() => setMobileExpanded((prev) => !prev)}
          aria-expanded={mobileExpanded}
        >
          <span className={styles.title}>
            {colorMode === 'status' ? 'Стан черг' : 'Палітра черг'}
            {activeQueue ? ` • ${activeQueue}` : hasDaySchedule ? ` • ${offQueues.size}/${QUEUE_IDS.length} вимк.` : ''}
          </span>
          <span className={styles.chevron} aria-hidden="true">
            {mobileExpanded ? '▾' : '▸'}
          </span>
        </button>

        <span className={styles.desktopTitle}>
          {colorMode === 'status' ? 'Стан черг зараз' : 'Палітра черг'}
        </span>

        {activeQueue && (
          <div className={styles.headerActions}>
            <button
              type="button"
              className={`${styles.pinActionBtn} ${isActivePinned ? styles.pinActionActive : ''}`}
              onClick={() => onTogglePinQueue(activeQueue)}
              title={isActivePinned ? 'Відкріпити мою чергу' : 'Зберегти як мою чергу'}
            >
              {isActivePinned ? '⭐ Моя' : '☆ Моя'}
            </button>
            <button
              type="button"
              className={styles.resetBtn}
              onClick={() => onSelectQueue(null)}
            >
              Всі
            </button>
          </div>
        )}
      </div>

      <div className={`${styles.body} ${mobileExpanded ? styles.bodyOpen : ''}`}>
        {colorMode === 'status' && (
          <div className={styles.statusRow}>
            <span className={styles.statusItem}>
              <span className={styles.swatch} style={{ backgroundColor: STATUS_COLORS.on }} />
              Є світло
            </span>
            <span className={styles.statusItem}>
              <span className={styles.swatch} style={{ backgroundColor: STATUS_COLORS.off }} />
              Немає
            </span>
          </div>
        )}

        <div className={styles.grid}>
          {Object.entries(QUEUE_COLORS).map(([queue, paletteColor]) => {
            const isActive = activeQueue === queue;
            const isPinned = pinnedQueue === queue;
            const isDimmed = activeQueue !== null && !isActive;
            const dotColor =
              colorMode === 'status' && hasDaySchedule
                ? offQueues.has(queue)
                  ? STATUS_COLORS.off
                  : STATUS_COLORS.on
                : paletteColor;

            return (
              <button
                key={queue}
                type="button"
                onClick={() => onSelectQueue(isActive ? null : queue)}
                aria-pressed={isActive}
                className={`${styles.chip} ${isActive ? styles.chipActive : ''} ${
                  isDimmed ? styles.chipDimmed : ''
                }`}
              >
                <span className={styles.swatch} style={{ backgroundColor: dotColor }} />
                <span>{queue}</span>
                {isPinned && (
                  <span className={styles.starMark} title="Моя черга" aria-label="Моя черга">
                    ★
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
