import http from 'node:http';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ImpactSimulator } from '../src/components/ImpactSimulator';
import { TopNav } from '../src/components/TopNav';
import { createApiApp } from '../src/server/app';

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

  it('returns health check with security headers and without x-powered-by', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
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
        profile: {
          householdSize: 4,
          vulnerability: 'children',
          commuteMode: 'public_transit',
          homeSetup: 'cross_ventilation',
          cookingFuel: 'lpg_piped_gas',
          outdoorMinutesPerDay: 60,
        },
      }),
    });
    expect(res.status).toBe(503);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain('GEMINI_API_KEY');
  });
});

describe('Accessible Component Rendering', () => {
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
});
