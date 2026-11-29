import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { ActionPlanSection } from '../src/components/ActionPlanSection';
import { AirAlertControl } from '../src/components/AirAlertControl';
import { OfflineIndicator } from '../src/components/OfflineIndicator';
import { SevenDayTrendChart } from '../src/components/SevenDayTrendChart';
import {
  buildAqiAlertPayload,
  isAirQualityBelowHealthy,
} from '../src/utils/airQualityNotifications';
import {
  loadCachedActionPlan,
  loadCachedProfile,
  loadCachedSnapshot,
  loadLastLocation,
  locationStorageKey,
  saveCachedActionPlan,
  saveCachedProfile,
  saveCachedSnapshot,
  saveLastLocation,
} from '../src/utils/offlineStorage';

describe('PWA Offline Storage Utilities', () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it('computes stable coordinate keys for offline caching', () => {
    expect(locationStorageKey({ latitude: 28.6139, longitude: 77.209 })).toBe(
      '28.61_77.21'
    );
  });

  it('persists and retrieves snapshots, profiles, locations, and plans when localStorage is available', () => {
    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
        clear: () => {
          store.clear();
        },
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() {
          return store.size;
        },
      },
    };

    const loc = {
      id: 'delhi',
      name: 'New Delhi',
      country: 'India',
      latitude: 28.6139,
      longitude: 77.209,
    };

    saveLastLocation(loc);
    expect(loadLastLocation()?.name).toBe('New Delhi');

    const profile = {
      householdSize: 4,
      vulnerability: 'children' as const,
      commuteMode: 'public_transit' as const,
      homeSetup: 'hepa_purifier' as const,
      cookingFuel: 'induction_electric' as const,
      outdoorMinutesPerDay: 45,
    };
    saveCachedProfile(profile);
    expect(loadCachedProfile()?.homeSetup).toBe('hepa_purifier');

    const snapshot = {
      location: loc,
      current: {
        observedAt: '2026-11-25T10:00',
        usAqi: 210,
        europeanAqi: 120,
        pm25: 135,
        pm10: 195,
        no2: 45,
        so2: 12,
        o3: 24,
        co: 900,
        uvIndex: 2,
        dust: 20,
        temperatureC: 15,
        humidityPct: 70,
        windSpeedKmh: 5,
      },
      hourly: [],
      dailyHistory: [],
      bestVentilationWindow: {
        startHourLabel: '1:00 PM',
        endHourLabel: '3:00 PM',
        avgAqi: 140,
        avgPm25: 72,
      },
      peakSmogWindow: {
        startHourLabel: '9:00 PM',
        endHourLabel: '11:00 PM',
        avgAqi: 265,
        avgPm25: 188,
      },
      winterInversionRisk: 'high' as const,
      fetchedAt: '2026-11-25T10:05:00.000Z',
      source: 'Open-Meteo',
    };
    saveCachedSnapshot(snapshot);
    expect(loadCachedSnapshot(loc)?.current.usAqi).toBe(210);

    const plan = {
      headline: 'Stay indoors during evening peak',
      riskSummary: 'High winter inversion risk',
      maskGuidance: 'Wear N95 outdoors',
      ventilationDirective: 'Ventilate 1–3 PM only',
      dailyRoutine: [],
      indoorHacks: [],
      sustainableAlternatives: [],
      impactExplanation: 'Reduces PM2.5 exposure.',
      generatedAt: '2026-11-25T10:06:00.000Z',
    };
    saveCachedActionPlan(loc, plan);
    expect(loadCachedActionPlan(loc)?.headline).toBe(
      'Stay indoors during evening peak'
    );
  });

  it('renders accessible OfflineIndicator banner when showing cached snapshot', () => {
    const html = renderToStaticMarkup(
      React.createElement(OfflineIndicator, {
        isShowingCachedSnapshot: true,
        cachedTimestamp: '2026-11-25T10:05:00.000Z',
      })
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('Using Cached Telemetry');
  });
});

describe('Service Worker Notifications, 7-Day Trend & Social Sharing', () => {
  it('evaluates Healthy threshold and builds actionable alert notification payload', () => {
    expect(isAirQualityBelowHealthy(45, 50)).toBe(false);
    expect(isAirQualityBelowHealthy(85, 50)).toBe(true);

    const payload = buildAqiAlertPayload(
      {
        location: {
          id: 'delhi',
          name: 'New Delhi',
          country: 'India',
          latitude: 28.61,
          longitude: 77.2,
        },
        current: {
          observedAt: '2026-11-27T08:00',
          usAqi: 185,
          europeanAqi: 110,
          pm25: 112.4,
          pm10: 180,
          no2: 40,
          so2: 14,
          o3: 25,
          co: 950,
          uvIndex: 1,
          dust: 15,
          temperatureC: 14,
          humidityPct: 68,
          windSpeedKmh: 6,
        },
        hourly: [],
        dailyHistory: [],
        bestVentilationWindow: {
          startHourLabel: '2:00 PM',
          endHourLabel: '4:00 PM',
          avgAqi: 130,
          avgPm25: 62,
        },
        peakSmogWindow: {
          startHourLabel: '8:00 PM',
          endHourLabel: '10:00 PM',
          avgAqi: 240,
          avgPm25: 165,
        },
        winterInversionRisk: 'high',
        fetchedAt: '2026-11-27T08:00:00Z',
        source: 'Open-Meteo',
      },
      50
    );
    expect(payload.title).toContain('Smog Alert: New Delhi US AQI 185');
    expect(payload.body).toContain('Healthy threshold (50)');
    expect(payload.body).toContain('2:00 PM–4:00 PM');
  });

  it('renders AirAlertControl, SevenDayTrendChart, and ActionPlanSection Share Routine button', () => {
    const alertHtml = renderToStaticMarkup(
      React.createElement(AirAlertControl, { snapshot: null })
    );
    expect(alertHtml).toContain('Service Worker Smog Alerts');
    expect(alertHtml).toContain('Enable Air Alerts');

    const trendHtml = renderToStaticMarkup(
      React.createElement(SevenDayTrendChart, {
        cityName: 'New Delhi',
        dailyHistory: [
          {
            date: '2026-11-26',
            dateLabel: 'Nov 26',
            avgAqi: 168,
            maxAqi: 225,
            minAqi: 112,
            avgPm25: 88.2,
            maxPm25: 142.0,
          },
        ],
      })
    );
    expect(trendHtml).toContain('7-Day Historical Air Quality');
    expect(trendHtml).toContain('Nov 26');

    const planHtml = renderToStaticMarkup(
      React.createElement(ActionPlanSection, {
        snapshot: {
          location: {
            id: 'delhi',
            name: 'New Delhi',
            country: 'India',
            latitude: 28.61,
            longitude: 77.2,
          },
          current: {
            observedAt: '2026-11-27T08:00',
            usAqi: 185,
            europeanAqi: 110,
            pm25: 112.4,
            pm10: 180,
            no2: 40,
            so2: 14,
            o3: 25,
            co: 950,
            uvIndex: 1,
            dust: 15,
            temperatureC: 14,
            humidityPct: 68,
            windSpeedKmh: 6,
          },
          hourly: [],
          dailyHistory: [],
          bestVentilationWindow: {
            startHourLabel: '2:00 PM',
            endHourLabel: '4:00 PM',
            avgAqi: 130,
            avgPm25: 62,
          },
          peakSmogWindow: {
            startHourLabel: '8:00 PM',
            endHourLabel: '10:00 PM',
            avgAqi: 240,
            avgPm25: 165,
          },
          winterInversionRisk: 'high',
          fetchedAt: '2026-11-27T08:00:00Z',
          source: 'Open-Meteo',
        },
        profile: {
          householdSize: 4,
          vulnerability: 'children',
          commuteMode: 'public_transit',
          homeSetup: 'cross_ventilation',
          cookingFuel: 'lpg_piped_gas',
          outdoorMinutesPerDay: 60,
        },
        plan: {
          headline: 'Minimize outdoor exposure',
          riskSummary: 'Severe winter smog.',
          maskGuidance: 'Wear N95',
          ventilationDirective: 'Ventilate 2–4 PM',
          dailyRoutine: [
            {
              timeWindow: '2:00 PM - 4:00 PM',
              activity: 'Ventilation',
              recommendation: 'Open windows briefly during thermal mixing.',
              directImpact: 'Flushes indoor CO2 with minimal PM2.5 spike.',
              priority: 'essential',
            },
          ],
          indoorHacks: [
            {
              title: 'DIY Corsi-Rosenthal Filter Box',
              howTo: 'Attach MERV-13 filters to a 20-inch box fan.',
              costTier: 'low_cost',
              estimatedPm25DropPct: 48,
              directImpact: 'Captures fine winter soot indoors.',
            },
          ],
          sustainableAlternatives: [
            {
              currentHabit: 'Solo car commute',
              lowEmissionSwap: 'Metro transit',
              directImpact: 'Avoids 2.8 kg CO2e/day.',
              communityBenefit: 'Reduces neighborhood NO2.',
            },
          ],
          impactExplanation: 'Reduces PM2.5 dose.',
          generatedAt: '2026-11-27T08:00:00Z',
        },
        isLoading: false,
        error: null,
        onGenerate: () => {},
      })
    );
    expect(planHtml).toContain('Share Routine');
    expect(planHtml).toContain('DIY Corsi-Rosenthal Filter Box');
    expect(planHtml).toContain('Metro transit');
  });
});
