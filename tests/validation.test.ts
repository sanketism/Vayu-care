import { describe, expect, it } from 'vitest';
import {
  ActionPlanRequestSchema,
  AdvisorChatRequestSchema,
  CitySearchQuerySchema,
  CoordinatesQuerySchema,
  TailoredActionPlanOutputSchema,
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

  it('validates structured Gemini action plan JSON output and rejects invalid enums', () => {
    const validPlan = {
      headline: 'Seal evening drafts and ventilate 1–4 PM',
      riskSummary: 'High evening thermal inversion traps PM2.5 near street level.',
      maskGuidance: 'Use fitted N95 outdoors whenever AQI exceeds 150.',
      ventilationDirective: 'Open windows briefly between 1:00 PM and 4:00 PM.',
      dailyRoutine: [
        {
          timeWindow: '1:00 PM - 4:00 PM',
          activity: 'Cross-ventilation & errands',
          recommendation: 'Air out rooms for 15 minutes and complete essential errands.',
          directImpact: 'Cuts indoor CO2 while avoiding peak PM2.5.',
          priority: 'essential',
        },
      ],
      indoorHacks: [
        {
          title: 'DIY Corsi-Rosenthal Fan Filter',
          howTo: 'Tape MERV-13 filters around a 20-inch box fan.',
          costTier: 'low_cost',
          estimatedPm25DropPct: 48,
          directImpact: 'Captures fine soot indoors during overnight inversions.',
        },
      ],
      sustainableAlternatives: [
        {
          currentHabit: 'Solo petrol car trip',
          lowEmissionSwap: 'Metro rail + last-mile walk',
          directImpact: 'Avoids ~2.8 kg CO2e/day and street NO2 exposure.',
          communityBenefit: 'Reduces neighborhood congestion emissions.',
        },
      ],
      impactExplanation:
        'Combining filtration and cleaner transit lowers both family inhaled dose and local emissions.',
    };

    expect(TailoredActionPlanOutputSchema.safeParse(validPlan).success).toBe(true);
    expect(
      TailoredActionPlanOutputSchema.safeParse({
        ...validPlan,
        indoorHacks: [
          {
            ...validPlan.indoorHacks[0],
            estimatedPm25DropPct: 140,
          },
        ],
      }).success
    ).toBe(false);
  });
});
