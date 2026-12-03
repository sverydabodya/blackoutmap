import { useEffect, useRef, useState } from 'react';
import { searchLocations } from '../../api/mapApi';
import type { LocationSearchResult } from '../../types/map';
import styles from './LocationSearch.module.css';

interface LocationSearchProps {
  onSelectLocation: (result: LocationSearchResult) => void;
}

export function LocationSearch({ onSelectLocation }: LocationSearchProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setActiveIndex(-1);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsSearching(true);
      searchLocations(trimmed, controller.signal)
          .then((data) => {
            if (controller.signal.aborted) return;
            setResults(data);
            setActiveIndex(data.length > 0 ? 0 : -1);
            setIsOpen(true);
            setIsSearching(false);
          })
          .catch((err: unknown) => {
            if (controller.signal.aborted) return;
            console.error('Помилка пошуку адреси:', err);
            setResults([]);
            setActiveIndex(-1);
            setIsSearching(false);
          });
    }, 260);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (item: LocationSearchResult) => {
    setQuery(item.displayName);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelectLocation(item);
  };

  const handleClear = () => {
    setQuery('');
    setResults([]);
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (!isOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < results.length) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    }
  };

  return (
      <div ref={containerRef} className={styles.container}>
        <div className={styles.inputWrap}>
        <span className={styles.iconBadge} aria-hidden="true">
          <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.35" y2="16.35" />
          </svg>
        </span>

          <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => {
                if (results.length > 0) setIsOpen(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Пошук вулиці або будинку (напр. Незалежності 10)…"
              aria-label="Пошук за адресою"
              aria-expanded={isOpen}
              aria-autocomplete="list"
              className={styles.input}
          />

          {isSearching && <span className={styles.spinner} aria-hidden="true" />}

          {query && !isSearching && (
              <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Очистити пошук"
                  title="Очистити"
                  className={styles.clearBtn}
              >
                ✕
              </button>
          )}
        </div>

        {isOpen && query.trim().length >= 2 && (
            <ul className={styles.dropdown} role="listbox" aria-label="Результати пошуку">
              {results.length === 0 ? (
                  <li className={styles.emptyItem}>
                    {isSearching ? 'Пошук адреси…' : 'Адресу не знайдено'}
                  </li>
              ) : (
                  results.map((item, idx) => {
                    const isHighlighted = idx === activeIndex;
                    return (
                        <li key={`${item.osmId}-${idx}`}>
                          <button
                              type="button"
                              role="option"
                              aria-selected={isHighlighted}
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={() => handleSelect(item)}
                              className={`${styles.resultBtn} ${isHighlighted ? styles.resultBtnActive : ''}`}
                          >
                    <span className={styles.resultMain}>
                      <span className={styles.pinIcon} aria-hidden="true">
                        📍
                      </span>
                      <span className={styles.resultStreet}>
                        {item.street}
                        {item.house ? `, ${item.house}` : ''}
                      </span>
                    </span>
                            <span className={styles.resultCity}>{item.city}</span>
                          </button>
                        </li>
                    );
                  })
              )}
            </ul>
        )}
      </div>
  );
}