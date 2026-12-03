import { BASE_MAP_OPTIONS, QUEUE_IDS } from '../../constants/map';
import type { BaseMapType, LocationSearchResult, MapColorMode } from '../../types/map';
import type { ScheduleFreshness } from '../../types/schedule';
import { formatTimeUa } from '../../utils/dateTime';
import { LocationSearch } from '../LocationSearch/LocationSearch';
import styles from './HeaderBar.module.css';

interface HeaderBarProps {
    baseMap: BaseMapType;
    colorMode: MapColorMode;
    offCount: number;
    now: Date;
    isLoading: boolean;
    freshness: ScheduleFreshness;
    onChangeBaseMap: (type: BaseMapType) => void;
    onChangeMode: (mode: MapColorMode) => void;
    onOpenMatrix: () => void;
    onSelectLocation: (result: LocationSearchResult) => void;
}

export function HeaderBar({
                              baseMap,
                              colorMode,
                              offCount,
                              now,
                              isLoading,
                              freshness,
                              onChangeBaseMap,
                              onChangeMode,
                              onOpenMatrix,
                              onSelectLocation,
                          }: HeaderBarProps) {
    const timeFormatted = formatTimeUa(now);
    const totalQueues = QUEUE_IDS.length;

    const statusSummary = isLoading
        ? 'завантаження…'
        : !freshness.hasDaySchedule
            ? 'немає графіка'
            : offCount > 0
                ? `вимкнено ${offCount}/${totalQueues}`
                : 'усі зі світлом';

    const freshnessLabel = freshness.scheduleApprovedSince ?? freshness.createdAt;

    return (
        <header className={styles.header}>
            <div className={styles.leftCluster}>
                <div className={styles.surface}>
                    <div className={styles.iconBox} aria-hidden="true">
                        ⚡
                    </div>
                    <div className={styles.titleGroup}>
            <span className={styles.title}>
              Моніторинг світла <span className={styles.titleTime}>• {timeFormatted}</span>
            </span>
                        <span className={styles.subtitle}>
              Івано-Франківськ • {statusSummary}
            </span>
                        {freshnessLabel && (
                            <span
                                className={styles.freshness}
                                title={
                                    freshness.createdAt && freshness.scheduleApprovedSince
                                        ? `Затверджено: ${freshness.scheduleApprovedSince} • Оновлено: ${freshness.createdAt}`
                                        : undefined
                                }
                            >
                {freshness.scheduleApprovedSince
                    ? `Затверджено: ${freshness.scheduleApprovedSince}`
                    : `Оновлено: ${freshness.createdAt}`}
              </span>
                        )}
                    </div>
                </div>

                <div className={styles.searchSlot}>
                    <LocationSearch onSelectLocation={onSelectLocation} />
                </div>
            </div>

            <div className={styles.controlsGroup}>
                <button
                    type="button"
                    onClick={onOpenMatrix}
                    className={styles.actionBtn}
                    aria-label="Відкрити таблицю графіків"
                    title="Таблиця графіків"
                >
                    <span aria-hidden="true">📊</span>
                    <span className={styles.actionBtnLabel}>Таблиця</span>
                </button>

                <div className={styles.segmentedControl} role="group" aria-label="Режим відображення карти">
                    <button
                        type="button"
                        onClick={() => onChangeMode('status')}
                        aria-pressed={colorMode === 'status'}
                        className={`${styles.segmentBtn} ${colorMode === 'status' ? styles.segmentBtnActive : ''}`}
                    >
                        Стан зараз
                    </button>
                    <button
                        type="button"
                        onClick={() => onChangeMode('queues')}
                        aria-pressed={colorMode === 'queues'}
                        className={`${styles.segmentBtn} ${colorMode === 'queues' ? styles.segmentBtnActive : ''}`}
                    >
                        Черги
                    </button>
                </div>

                <div className={styles.segmentedControl} role="group" aria-label="Тип підкладки карти">
                    {BASE_MAP_OPTIONS.map((option) => {
                        const isActive = baseMap === option.id;
                        return (
                            <button
                                key={option.id}
                                type="button"
                                onClick={() => onChangeBaseMap(option.id)}
                                aria-pressed={isActive}
                                aria-label={option.label}
                                title={option.label}
                                className={`${styles.segmentBtn} ${isActive ? styles.segmentBtnActive : ''}`}
                            >
                                <span aria-hidden="true">{option.icon}</span>
                                <span className={styles.baseMapLabel}>{option.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </header>
    );
}