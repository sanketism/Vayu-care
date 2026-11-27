import { z } from 'zod';

export const CitySearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, 'Search query must be at least 2 characters.')
    .max(80, 'Search query is too long.')
    .regex(/^[\p{L}\p{N}\s,.'-]+$/u, 'Search query contains unsupported characters.'),
});

export const CoordinatesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  name: z.string().trim().min(1).max(100).optional(),
  country: z.string().trim().min(1).max(100).optional(),
  admin1: z.string().trim().max(100).optional(),
  timezone: z.string().trim().max(64).optional(),
});

export const HouseholdProfileSchema = z.object({
  householdSize: z.number().int().min(1).max(20),
  vulnerability: z.enum([
    'general',
    'children',
    'elderly',
    'asthma_respiratory',
    'pregnant',
  ]),
  commuteMode: z.enum([
    'car_petrol',
    'two_wheeler',
    'public_transit',
    'walk_cycle',
    'work_from_home',
  ]),
  homeSetup: z.enum([
    'hepa_purifier',
    'cross_ventilation',
    'ac_recirculate',
    'drafty_windows',
  ]),
  cookingFuel: z.enum([
    'induction_electric',
    'lpg_piped_gas',
    'biomass_wood',
  ]),
  outdoorMinutesPerDay: z.number().int().min(0).max(720),
});

export const TelemetryContextSchema = z.object({
  usAqi: z.number().min(0).max(1000),
  pm25: z.number().min(0).max(2000),
  pm10: z.number().min(0).max(3000),
  no2: z.number().min(0).max(2000),
  o3: z.number().min(0).max(2000),
  windSpeedKmh: z.number().min(0).max(300),
  temperatureC: z.number().min(-60).max(65),
  humidityPct: z.number().min(0).max(100),
  bestWindowLabel: z.string().trim().min(1).max(80),
  peakWindowLabel: z.string().trim().min(1).max(80),
  winterInversionRisk: z.enum(['low', 'moderate', 'high']),
});

export const LocationSummarySchema = z.object({
  name: z.string().trim().min(1).max(100),
  country: z.string().trim().min(1).max(100),
});

export const ActionPlanRequestSchema = z.object({
  location: LocationSummarySchema,
  telemetry: TelemetryContextSchema,
  profile: HouseholdProfileSchema,
});

export const ChatHistoryItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(1500),
});

export const AdvisorChatRequestSchema = z.object({
  location: LocationSummarySchema,
  telemetry: TelemetryContextSchema,
  profile: HouseholdProfileSchema,
  question: z.string().trim().min(2).max(600),
  history: z.array(ChatHistoryItemSchema).max(10).default([]),
});

export type ActionPlanRequest = z.infer<typeof ActionPlanRequestSchema>;
export type AdvisorChatRequest = z.infer<typeof AdvisorChatRequestSchema>;
