import { describe, expect, it } from 'vitest';
import {
  aggregateDailyHistory,
  analyzeHourlyWindows,
  buildCommunityBulletin,
  buildShareableRoutineText,
  buildTelemetryPayload,
  calculateChoiceImpact,
  calculateHouseholdRiskScore,
  classifyUsAqi,
  computeWhoRatio,
  formatHourLabel,
} from '../src/domain/airQuality';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  HourlyAirReading,
} from '../src/types/airQuality';

const baseProfile: HouseholdProfile = {
  householdSize: 4,
  vulnerability: 'general',
  commuteMode: 'work_from_home',
  homeSetup: 'hepa_purifier',
  cookingFuel: 'induction_electric',
  outdoorMinutesPerDay: 30,
};

describe('classifyUsAqi', () => {
  it('classifies all standard US EPA AQI thresholds accurately', () => {
    expect(classifyUsAqi(25).level).toBe('good');
    expect(classifyUsAqi(75).level).toBe('moderate');
    expect(classifyUsAqi(125).level).toBe('sensitive');
    expect(classifyUsAqi(175).level).toBe('unhealthy');
    expect(classifyUsAqi(250).level).toBe('very_unhealthy');
    expect(classifyUsAqi(360).level).toBe('hazardous');
  });

  it('handles negative or non-finite values safely', () => {
    expect(classifyUsAqi(-10).level).toBe('good');
    expect(classifyUsAqi(Number.NaN).label).toBe('Good');
  });
});

describe('computeWhoRatio', () => {
  it('computes WHO 24-hour guideline exceedance ratios accurately', () => {
    expect(computeWhoRatio('pm25', 15)).toBe(1);
    expect(computeWhoRatio('pm25', 90)).toBe(6);
    expect(computeWhoRatio('no2', 50)).toBe(2);
    expect(computeWhoRatio('pm25', 0)).toBe(0);
  });
});

describe('analyzeHourlyWindows', () => {
  it('identifies lowest PM2.5 ventilation window, peak smog window, and high inversion risk', () => {
    const hourly: HourlyAirReading[] = Array.from({ length: 12 }, (_, idx) => {
      // Simulate severe morning/night smog and cleaner afternoon (hours 4-6)
      const isAfternoonClean = idx >= 4 && idx <= 6;
      const isPeakSmog = idx >= 9;
      return {
        time: `2026-11-25T${String(idx + 8).padStart(2, '0')}:00`,
        usAqi: isAfternoonClean ? 95 : isPeakSmog ? 280 : 180,
        pm25: isAfternoonClean ? 32 : isPeakSmog ? 195 : 110,
        pm10: 150,
        no2: 45,
        o3: 30,
        windSpeedKmh: 4.5,
        temperatureC: 11,
      };
    });

    const result = analyzeHourlyWindows(hourly);
    expect(result.bestVentilationWindow.avgPm25).toBe(32);
    expect(result.peakSmogWindow.avgPm25).toBe(195);
    expect(result.winterInversionRisk).toBe('high');
  });

  it('handles empty hourly arrays gracefully', () => {
    const result = analyzeHourlyWindows([]);
    expect(result.bestVentilationWindow.avgAqi).toBe(0);
    expect(result.winterInversionRisk).toBe('low');
  });
});

describe('calculateHouseholdRiskScore', () => {
  it('assigns significantly higher risk for asthma + biomass + drafty windows than protected home', () => {
    const lowRisk = calculateHouseholdRiskScore(160, 75, baseProfile);

    const vulnerableProfile: HouseholdProfile = {
      householdSize: 5,
      vulnerability: 'asthma_respiratory',
      commuteMode: 'two_wheeler',
      homeSetup: 'drafty_windows',
      cookingFuel: 'biomass_wood',
      outdoorMinutesPerDay: 120,
    };
    const highRisk = calculateHouseholdRiskScore(160, 75, vulnerableProfile);

    expect(highRisk.score).toBeGreaterThan(lowRisk.score);
    expect(highRisk.tier).toBe('Critical');
  });
});

describe('calculateChoiceImpact', () => {
  it('reduces projected indoor PM2.5 multiplicatively and accumulates CO2e savings', () => {
    const noneSelected = calculateChoiceImpact([], 100);
    expect(noneSelected.baselineIndoorPm25).toBe(72);
    expect(noneSelected.projectedIndoorPm25).toBe(72);
    expect(noneSelected.co2AvoidedKgPerDay).toBe(0);

    const protectedResult = calculateChoiceImpact(
      ['hepa_filtration', 'induction_cooking', 'transit_commute'],
      100
    );
    expect(protectedResult.projectedIndoorPm25).toBeLessThan(noneSelected.projectedIndoorPm25);
    expect(protectedResult.totalExposureReductionPct).toBeGreaterThan(40);
    expect(protectedResult.co2AvoidedKgPerDay).toBe(4.2);
    expect(protectedResult.monthlyCo2AvoidedKg).toBe(126);
  });
});

describe('buildCommunityBulletin', () => {
  it('formats a plain-text neighborhood smog bulletin with telemetry and risk info', () => {
    const snapshot: AirQualitySnapshot = {
      location: {
        id: 'delhi',
        name: 'New Delhi',
        country: 'India',
        latitude: 28.61,
        longitude: 77.2,
      },
      current: {
        observedAt: '2026-11-25T08:00',
        usAqi: 245,
        europeanAqi: 130,
        pm25: 168.4,
        pm10: 250,
        no2: 62,
        so2: 18,
        o3: 24,
        co: 1200,
        uvIndex: 1.5,
        dust: 30,
        temperatureC: 14,
        humidityPct: 72,
        windSpeedKmh: 5.2,
      },
      hourly: [],
      dailyHistory: [],
      bestVentilationWindow: {
        startHourLabel: '1:00 PM',
        endHourLabel: '3:00 PM',
        avgAqi: 165,
        avgPm25: 84,
      },
      peakSmogWindow: {
        startHourLabel: '8:00 PM',
        endHourLabel: '10:00 PM',
        avgAqi: 295,
        avgPm25: 215,
      },
      winterInversionRisk: 'high',
      fetchedAt: '2026-11-25T08:05:00.000Z',
      source: 'Open-Meteo',
    };

    const bulletin = buildCommunityBulletin(snapshot, baseProfile);
    expect(bulletin).toContain('New Delhi, India');
    expect(bulletin).toContain('US AQI 245 (Very Unhealthy)');
    expect(bulletin).toContain('1:00 PM - 3:00 PM');

    const shareText = buildShareableRoutineText(snapshot, {
      headline: 'Keep windows sealed during evening inversion',
      riskSummary: 'Severe PM2.5.',
      maskGuidance: 'N95 outdoors',
      ventilationDirective: 'Open 1–3 PM only',
      dailyRoutine: [
        {
          timeWindow: '1:00 PM - 3:00 PM',
          activity: 'Ventilation',
          recommendation: 'Brief cross-ventilation',
          directImpact: 'Flushes indoor CO2',
          priority: 'essential',
        },
      ],
      indoorHacks: [],
      sustainableAlternatives: [
        {
          currentHabit: 'Solo car',
          lowEmissionSwap: 'Metro transit',
          directImpact: '-2.8 kg CO2e/day',
          communityBenefit: 'Less street NO2',
        },
      ],
      impactExplanation: 'Cuts PM2.5 dose.',
      generatedAt: '2026-11-25T08:10:00.000Z',
    });
    expect(shareText).toContain('VayuCare Family Air Plan — New Delhi, India');
    expect(shareText).toContain('Metro transit');
  });
});

describe('aggregateDailyHistory', () => {
  it('groups hourly readings into up to 7 chronological daily summaries', () => {
    const times: string[] = [];
    const aqis: number[] = [];
    const pms: number[] = [];
    for (let d = 18; d <= 26; d++) {
      times.push(`2026-11-${d}T08:00`, `2026-11-${d}T16:00`);
      aqis.push(120 + d, 80 + d);
      pms.push(55 + d, 35 + d);
    }

    const daily = aggregateDailyHistory(times, aqis, pms, '2026-11-25T10:00');
    expect(daily).toHaveLength(7);
    expect(daily[0].date).toBe('2026-11-19');
    expect(daily[6].date).toBe('2026-11-25');
    expect(daily[6].maxAqi).toBe(145);
    expect(daily[6].minAqi).toBe(105);
  });
});

describe('buildTelemetryPayload & formatHourLabel', () => {
  it('constructs a consistent location + telemetry payload for AI endpoints', () => {
    const payload = buildTelemetryPayload({
      location: {
        id: 'delhi',
        name: 'New Delhi',
        country: 'India',
        latitude: 28.61,
        longitude: 77.2,
      },
      current: {
        observedAt: '2026-11-25T08:00',
        usAqi: 245,
        europeanAqi: 130,
        pm25: 168.4,
        pm10: 250,
        no2: 62,
        so2: 18,
        o3: 24,
        co: 1200,
        uvIndex: 1.5,
        dust: 30,
        temperatureC: 14,
        humidityPct: 72,
        windSpeedKmh: 5.2,
      },
      hourly: [],
      dailyHistory: [],
      bestVentilationWindow: {
        startHourLabel: '1:00 PM',
        endHourLabel: '3:00 PM',
        avgAqi: 165,
        avgPm25: 84,
      },
      peakSmogWindow: {
        startHourLabel: '8:00 PM',
        endHourLabel: '10:00 PM',
        avgAqi: 295,
        avgPm25: 215,
      },
      winterInversionRisk: 'high',
      fetchedAt: '2026-11-25T08:05:00.000Z',
      source: 'Open-Meteo',
    });

    expect(payload.location).toEqual({ name: 'New Delhi', country: 'India' });
    expect(payload.telemetry.bestWindowLabel).toBe('1:00 PM - 3:00 PM');
    expect(payload.telemetry.peakWindowLabel).toBe('8:00 PM - 10:00 PM');
    expect(payload.telemetry.winterInversionRisk).toBe('high');
  });

  it('gracefully falls back when formatting invalid date strings', () => {
    expect(formatHourLabel('invalidT14:30')).toBe('14:30');
    expect(formatHourLabel('raw-label')).toBe('raw-label');
  });
});
