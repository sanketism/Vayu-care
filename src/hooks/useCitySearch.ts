import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { LocationOption } from '../types/airQuality';

/**
 * Manages debounced city geocoding search, outside-click dismissal,
 * and keyboard combobox navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`).
 */
export function useCitySearch(onSelectLocation: (loc: LocationOption) => void) {
  const [query, setQueryState] = useState('');
  const [results, setResults] = useState<LocationOption[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const setQuery = (nextQuery: string) => {
    setQueryState(nextQuery);
    if (nextQuery.trim().length < 2) {
      setResults([]);
      setSearchError(null);
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `/api/locations/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        const data = (await res.json()) as {
          results?: LocationOption[];
          error?: string;
        };
        if (!res.ok) {
          setSearchError(data.error || 'Could not search cities.');
          setResults([]);
        } else {
          setResults(data.results ?? []);
          setIsOpen(true);
          setHighlightedIndex(-1);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSearchError('City search temporarily unavailable.');
        }
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const chooseLocation = (loc: LocationOption) => {
    onSelectLocation(loc);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        prev <= 0 ? results.length - 1 : prev - 1
      );
    } else if (e.key === 'Enter' && highlightedIndex >= 0) {
      e.preventDefault();
      chooseLocation(results[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  return {
    containerRef,
    query,
    setQuery,
    results,
    isSearching,
    isOpen,
    setIsOpen,
    searchError,
    highlightedIndex,
    chooseLocation,
    handleKeyDown,
  };
}
