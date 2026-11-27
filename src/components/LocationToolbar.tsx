import { LocateFixed, RefreshCw, Search } from 'lucide-react';
import React, { useEffect, useId, useRef, useState } from 'react';
import { PRESET_CITIES } from '../domain/airQuality';
import type { LocationOption } from '../types/airQuality';
import { PWAInstallButton } from './PWAInstallButton';

interface LocationToolbarProps {
  activeLocation: LocationOption;
  onSelectLocation: (loc: LocationOption) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export const LocationToolbar: React.FC<LocationToolbarProps> = ({
  activeLocation,
  onSelectLocation,
  onRefresh,
  isLoading,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationOption[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const inputId = useId();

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

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      setIsOpen(false);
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

  const handleChoose = (loc: LocationOption) => {
    onSelectLocation(loc);
    setQuery('');
    setResults([]);
    setIsOpen(false);
    setGeoStatus(null);
  };

  const handleGeolocate = () => {
    if (!('geolocation' in navigator)) {
      setGeoStatus('Browser geolocation is unavailable.');
      return;
    }
    setGeoStatus('Detecting coordinates…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(null);
        onSelectLocation({
          id: 'browser-geolocation',
          name: 'Your Current Area',
          country: 'Local Telemetry',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        });
      },
      () => {
        setGeoStatus('Location access declined. Select a city below.');
      },
      { timeout: 8000 }
    );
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
      handleChoose(results[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <section
      aria-label="City and sensor selection"
      className="border-b border-slate-200 bg-white"
    >
      <div className="mx-auto flex max-w-[1320px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div ref={containerRef} className="relative flex-1 max-w-md">
          <label htmlFor={inputId} className="sr-only">
            Search any city for real-time air quality
          </label>
          <div className="relative flex items-center">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
            />
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                if (results.length > 0) setIsOpen(true);
              }}
              placeholder="Search city (e.g. Delhi, Warsaw, Mexico City)…"
              aria-expanded={isOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              role="combobox"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus:border-teal-700 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
            />
            {isSearching && (
              <span className="absolute right-3 text-xs text-slate-500">
                Searching…
              </span>
            )}
          </div>

          {searchError && (
            <p role="alert" className="mt-1.5 text-xs text-rose-700">
              {searchError}
            </p>
          )}

          {isOpen && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Matching cities"
              className="absolute z-40 mt-1.5 max-h-64 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
            >
              {results.length === 0 ? (
                <li className="px-3.5 py-2.5 text-sm text-slate-500">
                  No matching cities found.
                </li>
              ) : (
                results.map((loc, idx) => (
                  <li key={loc.id} role="option" aria-selected={idx === highlightedIndex}>
                    <button
                      type="button"
                      onClick={() => handleChoose(loc)}
                      className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors ${
                        idx === highlightedIndex
                          ? 'bg-teal-50 text-teal-900'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-medium">
                        {loc.name}
                        {loc.admin1 ? `, ${loc.admin1}` : ''}
                      </span>
                      <span className="text-xs text-slate-500">{loc.country}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Quick city presets"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {PRESET_CITIES.map((city) => {
              const isActive =
                activeLocation.name === city.name &&
                activeLocation.country === city.country;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => handleChoose({ ...city })}
                  aria-pressed={isActive}
                  className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {city.name}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleGeolocate}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <LocateFixed aria-hidden="true" className="h-3.5 w-3.5 text-teal-700" />
            Use My Location
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Refresh live air quality readings"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <RefreshCw
              aria-hidden="true"
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>

          <PWAInstallButton />
        </div>
      </div>

      {geoStatus && (
        <div className="mx-auto max-w-[1320px] px-4 pb-3 text-xs text-slate-600 sm:px-6 lg:px-8">
          {geoStatus}
        </div>
      )}
    </section>
  );
};
