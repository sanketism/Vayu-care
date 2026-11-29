import type {
  AirQualitySnapshot,
  HouseholdProfile,
  TailoredActionPlan,
} from '../types/airQuality';
import { classifyUsAqi } from './classification';
import { calculateHouseholdRiskScore } from './riskAndImpact';

/** Formats a plain-text neighborhood smog bulletin for clipboard sharing. */
export function buildCommunityBulletin(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  plan?: TailoredActionPlan | null
): string {
  const classification = classifyUsAqi(snapshot.current.usAqi);
  const risk = calculateHouseholdRiskScore(
    snapshot.current.usAqi,
    snapshot.current.pm25,
    profile
  );

  const lines = [
    `VayuCare Smog Bulletin — ${snapshot.location.name}, ${snapshot.location.country}`,
    `Current Status: US AQI ${Math.round(snapshot.current.usAqi)} (${classification.label}) | PM2.5: ${snapshot.current.pm25.toFixed(1)} ug/m3`,
    `Best Ventilation Window: ${snapshot.bestVentilationWindow.startHourLabel} - ${snapshot.bestVentilationWindow.endHourLabel} (Avg PM2.5 ${snapshot.bestVentilationWindow.avgPm25} ug/m3)`,
    `Peak Smog Alert Window: ${snapshot.peakSmogWindow.startHourLabel} - ${snapshot.peakSmogWindow.endHourLabel} (Avg PM2.5 ${snapshot.peakSmogWindow.avgPm25} ug/m3)`,
    `Household Risk Tier: ${risk.tier} (${risk.score}/100) — ${risk.reason}`,
  ];

  if (plan) {
    lines.push(`Mask Guidance: ${plan.maskGuidance}`);
    lines.push(`Ventilation Plan: ${plan.ventilationDirective}`);
  } else {
    lines.push(`Guidance: ${classification.shortAdvice}`);
  }

  return lines.join('\n');
}

/** Formats a concise family routine summary suitable for Web Share API / messaging apps. */
export function buildShareableRoutineText(
  snapshot: AirQualitySnapshot,
  plan: TailoredActionPlan
): string {
  const topSteps = plan.dailyRoutine
    .slice(0, 3)
    .map((s) => `• ${s.timeWindow} (${s.activity}): ${s.recommendation}`)
    .join('\n');

  const topSwaps = plan.sustainableAlternatives
    .slice(0, 2)
    .map((a) => `• ${a.lowEmissionSwap} — ${a.directImpact}`)
    .join('\n');

  return [
    `VayuCare Family Air Plan — ${snapshot.location.name}, ${snapshot.location.country}`,
    `Live US AQI: ${Math.round(snapshot.current.usAqi)} | PM2.5: ${snapshot.current.pm25.toFixed(1)} µg/m³`,
    ``,
    `${plan.headline}`,
    `Mask Guidance: ${plan.maskGuidance}`,
    `Ventilation: ${plan.ventilationDirective}`,
    ``,
    `Key Daily Routine:`,
    topSteps,
    ``,
    `Low-Emission Swaps:`,
    topSwaps,
  ].join('\n');
}

/** Builds the shared location + telemetry request payload consumed by AI API endpoints. */
export function buildTelemetryPayload(snapshot: AirQualitySnapshot) {
  return {
    location: {
      name: snapshot.location.name,
      country: snapshot.location.country,
    },
    telemetry: {
      usAqi: snapshot.current.usAqi,
      pm25: snapshot.current.pm25,
      pm10: snapshot.current.pm10,
      no2: snapshot.current.no2,
      o3: snapshot.current.o3,
      windSpeedKmh: snapshot.current.windSpeedKmh,
      temperatureC: snapshot.current.temperatureC,
      humidityPct: snapshot.current.humidityPct,
      bestWindowLabel: `${snapshot.bestVentilationWindow.startHourLabel} - ${snapshot.bestVentilationWindow.endHourLabel}`,
      peakWindowLabel: `${snapshot.peakSmogWindow.startHourLabel} - ${snapshot.peakSmogWindow.endHourLabel}`,
      winterInversionRisk: snapshot.winterInversionRisk,
    },
  };
}
