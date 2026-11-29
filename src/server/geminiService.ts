import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { TailoredActionPlan } from '../types/airQuality';
import {
  type ActionPlanRequest,
  type AdvisorChatRequest,
  TailoredActionPlanOutputSchema,
} from './validation';

const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

function extractErrorStatus(error: unknown): number | undefined {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number'
  ) {
    return error.status;
  }
  return undefined;
}

async function withRetry<T>(operation: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const status = extractErrorStatus(error);
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw error;
      }
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
      }
    }
  }
  throw lastError;
}

function describeProfile(profile: ActionPlanRequest['profile']): string {
  const vulnLabels: Record<ActionPlanRequest['profile']['vulnerability'], string> = {
    general: 'General healthy adults',
    children: 'Infants or school-age children present',
    elderly: 'Elderly family members (65+) present',
    asthma_respiratory: 'Family member with asthma, COPD, or respiratory sensitivity',
    pregnant: 'Pregnant household member present',
  };
  const commuteLabels: Record<ActionPlanRequest['profile']['commuteMode'], string> = {
    car_petrol: 'Petrol/diesel car commute',
    two_wheeler: 'Open-air motorcycle or scooter commute',
    public_transit: 'Metro, bus, or rail transit',
    walk_cycle: 'Walking or cycling outdoors',
    work_from_home: 'Primarily indoors / work from home',
  };
  const homeLabels: Record<ActionPlanRequest['profile']['homeSetup'], string> = {
    hepa_purifier: 'HEPA air purifier available at home',
    cross_ventilation: 'Natural cross-ventilation windows only (no purifier)',
    ac_recirculate: 'Split/central AC with indoor recirculation mode',
    drafty_windows: 'Older or drafty windows without filtration',
  };
  const cookingLabels: Record<ActionPlanRequest['profile']['cookingFuel'], string> = {
    induction_electric: 'Electric / induction cooktop',
    lpg_piped_gas: 'LPG / piped natural gas stove',
    biomass_wood: 'Wood, coal, or biomass stove / indoor space heater',
  };

  return [
    `Household size: ${profile.householdSize} people`,
    `Vulnerability: ${vulnLabels[profile.vulnerability]}`,
    `Primary commute: ${commuteLabels[profile.commuteMode]}`,
    `Home ventilation: ${homeLabels[profile.homeSetup]}`,
    `Cooking/heating fuel: ${cookingLabels[profile.cookingFuel]}`,
    `Daily outdoor time: ~${profile.outdoorMinutesPerDay} minutes`,
  ].join('\n');
}

/**
 * Generates a structured, household-specific smog action plan via server-side Gemini.
 * Validates the model JSON output against `TailoredActionPlanOutputSchema`.
 */
export async function generateTailoredActionPlan(
  input: ActionPlanRequest
): Promise<TailoredActionPlan> {
  const ai = createGeminiClient();
  const { location, telemetry, profile } = input;

  const prompt = `
You are VayuCare, an urban environmental health and clean-air assistant helping families and communities navigate winter smog and urban air pollution.

LIVE TELEMETRY FOR ${location.name}, ${location.country}:
- US AQI: ${telemetry.usAqi}
- PM2.5: ${telemetry.pm25} µg/m³ (WHO 24h guideline is 15 µg/m³)
- PM10: ${telemetry.pm10} µg/m³
- NO2: ${telemetry.no2} µg/m³
- Ozone (O3): ${telemetry.o3} µg/m³
- Wind Speed: ${telemetry.windSpeedKmh} km/h | Temp: ${telemetry.temperatureC}°C | Humidity: ${telemetry.humidityPct}%
- Winter Thermal Inversion Risk: ${telemetry.winterInversionRisk}
- Safest Ventilation Window (next 24h): ${telemetry.bestWindowLabel}
- Peak Smog Window (next 24h): ${telemetry.peakWindowLabel}

HOUSEHOLD CONTEXT:
${describeProfile(profile)}

TASK:
Create a practical, science-backed, non-alarmist daily smog survival and low-emission action plan tailored to this exact location, live telemetry, and household profile.
Requirements:
1. "dailyRoutine": 4 concrete time-slotted routine recommendations aligned with the safest ventilation window (${telemetry.bestWindowLabel}) and avoiding the peak smog window (${telemetry.peakWindowLabel}). Each item must state the exact "directImpact" (e.g. % exposure reduction or health mechanism).
2. "indoorHacks": 3 actionable indoor air quality hacks tailored to their home setup (${profile.homeSetup}) and cooking fuel (${profile.cookingFuel}) — include low-cost options like DIY Corsi-Rosenthal fan-filter boxes, damp mopping, window draft sealing, or exhaust scheduling. Include realistic "estimatedPm25DropPct" integers (5-65) and "directImpact".
3. "sustainableAlternatives": 3 realistic low-emission swaps tailored to their commute (${profile.commuteMode}) and household fuel, stating both "directImpact" (quantified emissions/exposure avoided) and "communityBenefit".
4. "impactExplanation": 2-3 clear sentences explaining how combining these behavioral shifts directly lowers both inhaled PM2.5 dose for this family and neighborhood winter smog precursors.
Keep every field concise, practical, and grounded in environmental health science.
`.trim();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an evidence-based urban air quality and public health advisor. Provide actionable, concise JSON output strictly adhering to the schema. Never give medical prescriptions; advise consulting a physician for acute respiratory distress.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            riskSummary: { type: Type.STRING },
            maskGuidance: { type: Type.STRING },
            ventilationDirective: { type: Type.STRING },
            dailyRoutine: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timeWindow: { type: Type.STRING },
                  activity: { type: Type.STRING },
                  recommendation: { type: Type.STRING },
                  directImpact: { type: Type.STRING },
                  priority: {
                    type: Type.STRING,
                    enum: ['essential', 'recommended', 'optional'],
                  },
                },
                required: [
                  'timeWindow',
                  'activity',
                  'recommendation',
                  'directImpact',
                  'priority',
                ],
              },
            },
            indoorHacks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  howTo: { type: Type.STRING },
                  costTier: {
                    type: Type.STRING,
                    enum: ['free', 'low_cost', 'equipment'],
                  },
                  estimatedPm25DropPct: { type: Type.INTEGER },
                  directImpact: { type: Type.STRING },
                },
                required: [
                  'title',
                  'howTo',
                  'costTier',
                  'estimatedPm25DropPct',
                  'directImpact',
                ],
              },
            },
            sustainableAlternatives: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  currentHabit: { type: Type.STRING },
                  lowEmissionSwap: { type: Type.STRING },
                  directImpact: { type: Type.STRING },
                  communityBenefit: { type: Type.STRING },
                },
                required: [
                  'currentHabit',
                  'lowEmissionSwap',
                  'directImpact',
                  'communityBenefit',
                ],
              },
            },
            impactExplanation: { type: Type.STRING },
          },
          required: [
            'headline',
            'riskSummary',
            'maskGuidance',
            'ventilationDirective',
            'dailyRoutine',
            'indoorHacks',
            'sustainableAlternatives',
            'impactExplanation',
          ],
        },
      },
    })
  );

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty action plan response.');
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawText);
  } catch {
    throw new Error('Gemini returned malformed JSON for the action plan.');
  }

  const parsed = TailoredActionPlanOutputSchema.parse(rawJson);
  return {
    ...parsed,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Answers a contextual air quality question grounded in live telemetry and household profile.
 */
export async function answerAirQualityQuestion(
  input: AdvisorChatRequest
): Promise<string> {
  const ai = createGeminiClient();
  const { location, telemetry, profile, question, history } = input;

  const systemInstruction = `
You are VayuCare, an urban air quality and winter smog advisor for families and communities.
Active Location: ${location.name}, ${location.country}
Live Air Quality: US AQI ${telemetry.usAqi}, PM2.5 ${telemetry.pm25} µg/m³, PM10 ${telemetry.pm10} µg/m³, NO2 ${telemetry.no2} µg/m³, O3 ${telemetry.o3} µg/m³, Wind ${telemetry.windSpeedKmh} km/h, Temp ${telemetry.temperatureC}°C, Inversion Risk: ${telemetry.winterInversionRisk}.
Best Ventilation Window: ${telemetry.bestWindowLabel}. Peak Smog Window: ${telemetry.peakWindowLabel}.
Household Profile:
${describeProfile(profile)}

Guidelines:
- Give clear, practical, structured guidance tailored to the family's profile and live numbers above.
- Always explain the direct impact of recommended choices (exposure reduction, indoor air improvement, or emissions avoided).
- Keep answers concise (120-200 words max), well-formatted in plain text or clean bullet points, and non-alarmist.
- Include a brief safety reminder to consult a clinician if someone experiences wheezing, chest tightness, or acute shortness of breath.
`.trim();

  const conversationContents = [
    ...history.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
    {
      role: 'user',
      parts: [{ text: question }],
    },
  ];

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: conversationContents,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('Gemini returned an empty advisor reply.');
  }
  return reply;
}
