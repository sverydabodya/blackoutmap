import type { DayOffset } from '../../types/schedule';
import styles from './DaySwitcher.module.css';

interface DaySwitcherProps {
  dayOffset: DayOffset;
  onChange: (offset: DayOffset) => void;
  size?: 'sm' | 'md';
}

export function DaySwitcher({ dayOffset, onChange, size = 'sm' }: DaySwitcherProps) {
  const sizeClass = size === 'md' ? styles.md : styles.sm;

  return (
    <div className={styles.group} role="group" aria-label="Вибір дня">
      <button
        type="button"
        onClick={() => onChange(0)}
        aria-pressed={dayOffset === 0}
        className={`${styles.button} ${sizeClass} ${dayOffset === 0 ? styles.active : ''}`}
      >
        Сьогодні
      </button>
      <button
        type="button"
        onClick={() => onChange(1)}
        aria-pressed={dayOffset === 1}
        className={`${styles.button} ${sizeClass} ${dayOffset === 1 ? styles.active : ''}`}
      >
        Завтра
      </button>
    </div>
  );
}
