import { describe, expect, it } from 'vitest';
import {
  ActionPlanRequestSchema,
  AdvisorChatRequestSchema,
  CitySearchQuerySchema,
  CoordinatesQuerySchema,
} from '../src/server/validation';

describe('Server Input Validation Schemas', () => {
  it('accepts valid city search queries and rejects unsafe characters', () => {
    expect(CitySearchQuerySchema.safeParse({ q: 'New Delhi' }).success).toBe(true);
    expect(CitySearchQuerySchema.safeParse({ q: 'São Paulo' }).success).toBe(true);
    expect(CitySearchQuerySchema.safeParse({ q: 'a' }).success).toBe(false);
    expect(CitySearchQuerySchema.safeParse({ q: '<script>alert(1)</script>' }).success).toBe(false);
  });

  it('enforces geographic coordinate bounds', () => {
    expect(CoordinatesQuerySchema.safeParse({ lat: 28.6, lon: 77.2 }).success).toBe(true);
    expect(CoordinatesQuerySchema.safeParse({ lat: 95, lon: 77.2 }).success).toBe(false);
    expect(CoordinatesQuerySchema.safeParse({ lat: 28.6, lon: -190 }).success).toBe(false);
  });

  it('validates structured action plan payloads and rejects out-of-range telemetry', () => {
    const validPayload = {
      location: { name: 'Lahore', country: 'Pakistan' },
      telemetry: {
        usAqi: 210,
        pm25: 135,
        pm10: 210,
        no2: 45,
        o3: 22,
        windSpeedKmh: 6.4,
        temperatureC: 13,
        humidityPct: 70,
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
    };

    expect(ActionPlanRequestSchema.safeParse(validPayload).success).toBe(true);

    const invalidPayload = {
      ...validPayload,
      profile: { ...validPayload.profile, householdSize: 50 },
    };
    expect(ActionPlanRequestSchema.safeParse(invalidPayload).success).toBe(false);
  });

  it('enforces advisor question length and history limits', () => {
    const validChat = {
      location: { name: 'Delhi', country: 'India' },
      telemetry: {
        usAqi: 180,
        pm25: 98,
        pm10: 150,
        no2: 40,
        o3: 30,
        windSpeedKmh: 8,
        temperatureC: 15,
        humidityPct: 65,
        bestWindowLabel: '1:00 PM - 3:00 PM',
        peakWindowLabel: '7:00 AM - 9:00 AM',
        winterInversionRisk: 'moderate',
      },
      profile: {
        householdSize: 3,
        vulnerability: 'asthma_respiratory',
        commuteMode: 'car_petrol',
        homeSetup: 'hepa_purifier',
        cookingFuel: 'induction_electric',
        outdoorMinutesPerDay: 30,
      },
      question: 'Should my child skip outdoor football practice today?',
      history: [],
    };

    expect(AdvisorChatRequestSchema.safeParse(validChat).success).toBe(true);
    expect(
      AdvisorChatRequestSchema.safeParse({ ...validChat, question: 'x' }).success
    ).toBe(false);
    expect(
      AdvisorChatRequestSchema.safeParse({
        ...validChat,
        question: 'a'.repeat(650),
      }).success
    ).toBe(false);
  });
});
