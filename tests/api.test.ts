import type { NextFunction, Request, Response } from 'express';
import http from 'node:http';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AdvisorChat } from '../src/components/AdvisorChat';
import { AqiDashboard } from '../src/components/AqiDashboard';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { HourlyForecastChart } from '../src/components/HourlyForecastChart';
import { HouseholdProfilePanel } from '../src/components/HouseholdProfilePanel';
import { ImpactSimulator } from '../src/components/ImpactSimulator';
import { LocationToolbar } from '../src/components/LocationToolbar';
import { PollutantTable } from '../src/components/PollutantTable';
import { TopNav } from '../src/components/TopNav';
import { fetchAirQualitySnapshot, searchCities } from '../src/server/airQualityApi';
import { createApiApp, createRateLimiter } from '../src/server/app';
import type { AirQualitySnapshot, HouseholdProfile } from '../src/types/airQuality';

const SAMPLE_SNAPSHOT: AirQualitySnapshot = {
  location: {
    id: 'delhi-in',
    name: 'New Delhi',
    admin1: 'Delhi',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata',
  },
  current: {
    observedAt: '2026-11-27T08:00',
    usAqi: 215,
    europeanAqi: 125,
    pm25: 140.5,
    pm10: 210,
    no2: 52,
    so2: 16,
    o3: 28,
    co: 1100,
    uvIndex: 1.5,
    dust: 24,
    temperatureC: 13.5,
    humidityPct: 74,
    windSpeedKmh: 5.4,
  },
  hourly: [
    {
      time: '2026-11-27T08:00',
      usAqi: 215,
      pm25: 140.5,
      pm10: 210,
      no2: 52,
      o3: 28,
      windSpeedKmh: 5.4,
      temperatureC: 13.5,
    },
    {
      time: '2026-11-27T14:00',
      usAqi: 145,
      pm25: 62.0,
      pm10: 115,
      no2: 34,
      o3: 42,
      windSpeedKmh: 11.2,
      temperatureC: 21.0,
    },
  ],
  dailyHistory: [],
  bestVentilationWindow: {
    startHourLabel: '1:00 PM',
    endHourLabel: '4:00 PM',
    avgAqi: 145,
    avgPm25: 62,
  },
  peakSmogWindow: {
    startHourLabel: '8:00 PM',
    endHourLabel: '11:00 PM',
    avgAqi: 245,
    avgPm25: 172,
  },
  winterInversionRisk: 'high',
  fetchedAt: '2026-11-27T08:05:00.000Z',
  source: 'Open-Meteo CAMS Air Quality & Meteorological Telemetry',
};

const SAMPLE_PROFILE: HouseholdProfile = {
  householdSize: 4,
  vulnerability: 'children',
  commuteMode: 'public_transit',
  homeSetup: 'cross_ventilation',
  cookingFuel: 'lpg_piped_gas',
  outdoorMinutesPerDay: 60,
};

describe('Express API Security & Validation Integration', () => {
  let server: http.Server;
  let baseUrl: string;
  const originalKey = process.env.GEMINI_API_KEY;

  beforeAll(async () => {
    const app = createApiApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr !== 'string') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    process.env.GEMINI_API_KEY = originalKey;
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('returns health check with hardened security headers and without x-powered-by', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-dns-prefetch-control')).toBe('off');
    expect(res.headers.get('permissions-policy')).toContain('geolocation=(self)');
    expect(res.headers.get('x-powered-by')).toBeNull();
    const json = (await res.json()) as { status: string };
    expect(json.status).toBe('ok');
  });

  it('rejects invalid city search queries with HTTP 400', async () => {
    const res = await fetch(`${baseUrl}/api/locations/search?q=a`);
    expect(res.status).toBe(400);
  });

  it('rejects out-of-range latitude/longitude with HTTP 400', async () => {
    const res = await fetch(`${baseUrl}/api/air-quality?lat=120&lon=10`);
    expect(res.status).toBe(400);
  });

  it('returns HTTP 503 cleanly when GEMINI_API_KEY is unset on AI action-plan route', async () => {
    delete process.env.GEMINI_API_KEY;
    const res = await fetch(`${baseUrl}/api/ai/action-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        location: { name: 'New Delhi', country: 'India' },
        telemetry: {
          usAqi: 220,
          pm25: 145,
          pm10: 210,
          no2: 50,
          o3: 25,
          windSpeedKmh: 5,
          temperatureC: 12,
          humidityPct: 75,
          bestWindowLabel: '2:00 PM - 4:00 PM',
          peakWindowLabel: '9:00 PM - 11:00 PM',
          winterInversionRisk: 'high',
        },
        profile: SAMPLE_PROFILE,
      }),
    });
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain('GEMINI_API_KEY');
  });
});

describe('Rate Limiter & Upstream Air Quality Proxy', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  it('allows requests up to limit, blocks excess with 429, and resets after window', () => {
    vi.useFakeTimers();
    const limiter = createRateLimiter(2, 1000);
    const next = vi.fn() as unknown as NextFunction;
    const req = { ip: '203.0.113.10' } as Request;
    const statusMock = vi.fn().mockReturnValue({ json: vi.fn() });
    const res = { status: statusMock } as unknown as Response;

    limiter(req, res, next);
    limiter(req, res, next);
    expect(next).toHaveBeenCalledTimes(2);

    limiter(req, res, next);
    expect(statusMock).toHaveBeenCalledWith(429);

    vi.advanceTimersByTime(1100);
    limiter(req, res, next);
    expect(next).toHaveBeenCalledTimes(3);
  });

  it('caches city geocoding results across repeated queries', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 1273294,
            name: 'Warsaw',
            admin1: 'Mazovia',
            country: 'Poland',
            latitude: 52.2297,
            longitude: 21.0122,
            timezone: 'Europe/Warsaw',
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const first = await searchCities('Warsaw');
    const second = await searchCities('warsaw');
    expect(first).toHaveLength(1);
    expect(second[0].country).toBe('Poland');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fetches and caches merged air quality + weather snapshots and throws on air API error', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          timezone: 'Europe/London',
          current: {
            time: '2026-11-27T09:00',
            us_aqi: 64,
            european_aqi: 38,
            pm2_5: 18.2,
            pm10: 29.1,
            nitrogen_dioxide: 21.4,
            sulphur_dioxide: 4.1,
            ozone: 48.0,
            carbon_monoxide: 310,
            uv_index: 1.2,
            dust: 5.0,
          },
          hourly: {
            time: ['2026-11-27T09:00', '2026-11-27T10:00'],
            us_aqi: [64, 58],
            pm2_5: [18.2, 16.0],
            pm10: [29.1, 25.0],
            nitrogen_dioxide: [21.4, 19.0],
            ozone: [48.0, 50.0],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            temperature_2m: 9.4,
            relative_humidity_2m: 80,
            wind_speed_10m: 14.2,
          },
          hourly: {
            time: ['2026-11-27T09:00', '2026-11-27T10:00'],
            temperature_2m: [9.4, 10.1],
            wind_speed_10m: [14.2, 15.0],
          },
        }),
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const snap = await fetchAirQualitySnapshot({
      id: 'london-test',
      name: 'London',
      country: 'United Kingdom',
      latitude: 51.51,
      longitude: -0.13,
    });
    expect(snap.current.usAqi).toBe(64);
    expect(snap.current.windSpeedKmh).toBe(14.2);
    expect(snap.hourly).toHaveLength(2);

    const cachedSnap = await fetchAirQualitySnapshot({
      id: 'london-test',
      name: 'London',
      country: 'United Kingdom',
      latitude: 51.51,
      longitude: -0.13,
    });
    expect(cachedSnap.current.usAqi).toBe(64);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 }) as unknown as typeof fetch;
    await expect(
      fetchAirQualitySnapshot({
        id: 'fail-test',
        name: 'FailCity',
        country: 'Nowhere',
        latitude: 12.34,
        longitude: 56.78,
      })
    ).rejects.toThrow('status 503');
  });
});

describe('Accessible Component Rendering & ErrorBoundary', () => {
  it('renders TopNav with semantic header, navigation landmark, and CTA button', () => {
    const html = renderToStaticMarkup(
      React.createElement(TopNav, {
        onGeneratePlan: () => {},
        isGeneratingPlan: false,
      })
    );
    expect(html).toContain('<header');
    expect(html).toContain('aria-label="Primary sections"');
    expect(html).toContain('VayuCare');
    expect(html).toContain('Generate AI Plan');
  });

  it('renders ImpactSimulator with checkboxes and quantified PM2.5 metrics', () => {
    const html = renderToStaticMarkup(
      React.createElement(ImpactSimulator, {
        ambientPm25: 120,
        cityName: 'New Delhi',
      })
    );
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('Outdoor Ambient PM2.5');
    expect(html).toContain('120');
  });

  it('renders AqiDashboard, HouseholdProfilePanel, HourlyForecastChart, and AdvisorChat accessibly', () => {
    const dashboardHtml = renderToStaticMarkup(
      React.createElement(AqiDashboard, {
        snapshot: SAMPLE_SNAPSHOT,
        isLoading: false,
        error: null,
        onRetry: () => {},
      })
    );
    expect(dashboardHtml).toContain('aria-live="polite"');
    expect(dashboardHtml).toContain('PM2.5 Fine Particulate');
    expect(dashboardHtml).toContain('215');

    const profileHtml = renderToStaticMarkup(
      React.createElement(HouseholdProfilePanel, {
        profile: SAMPLE_PROFILE,
        onChange: () => {},
        currentUsAqi: 215,
        currentPm25: 140.5,
      })
    );
    expect(profileHtml).toContain('Household Exposure Risk:');
    expect(profileHtml).toContain('Sensitive Group in Home');

    const chartHtml = renderToStaticMarkup(
      React.createElement(HourlyForecastChart, {
        hourly: SAMPLE_SNAPSHOT.hourly,
        cityName: 'New Delhi',
      })
    );
    expect(chartHtml).toContain('tabindex="0"');
    expect(chartHtml).toContain('role="button"');

    const chatHtml = renderToStaticMarkup(
      React.createElement(AdvisorChat, {
        snapshot: SAMPLE_SNAPSHOT,
        profile: SAMPLE_PROFILE,
      })
    );
    expect(chatHtml).toContain('Context-Aware Family Air Quality Advisor');
    expect(chatHtml).toContain('Ask Advisor');
  });

  it('renders ErrorBoundary children normally and produces fallback state on error', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        ErrorBoundary,
        { sectionName: 'Test Widget' },
        React.createElement('p', null, 'Telemetry online')
      )
    );
    expect(html).toContain('Telemetry online');

    const derived = ErrorBoundary.getDerivedStateFromError(
      new Error('Telemetry chart fault')
    );
    expect(derived).toEqual({
      hasError: true,
      errorMessage: 'Telemetry chart fault',
    });

    const toolbarHtml = renderToStaticMarkup(
      React.createElement(LocationToolbar, {
        activeLocation: SAMPLE_SNAPSHOT.location,
        onSelectLocation: () => {},
        onRefresh: () => {},
        isLoading: false,
      })
    );
    expect(toolbarHtml).toContain('role="combobox"');
    expect(toolbarHtml).toContain('Use My Location');
    expect(toolbarHtml).toContain('aria-label="Quick city presets"');

    const tableHtml = renderToStaticMarkup(
      React.createElement(PollutantTable, { current: SAMPLE_SNAPSHOT.current })
    );
    expect(tableHtml).toContain('<caption class="sr-only">');
    expect(tableHtml).toContain('scope="col"');
  });
});
