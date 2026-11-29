import type { AqiClassification } from '../types/airQuality';
import { WHO_24H_GUIDELINES } from './constants';

/** Classifies a raw US EPA AQI score into severity level, guidance, and accessible visual tokens. */
export function classifyUsAqi(rawAqi: number): AqiClassification {
  const aqi = Number.isFinite(rawAqi) ? Math.max(0, Math.round(rawAqi)) : 0;

  if (aqi <= 50) {
    return {
      level: 'good',
      label: 'Good',
      shortAdvice:
        'Air quality is clean. Ideal window for natural cross-ventilation and outdoor play.',
      textClass: 'text-emerald-800',
      surfaceClass: 'bg-emerald-50',
      borderClass: 'border-emerald-200',
      accentHex: '#059669',
    };
  }
  if (aqi <= 100) {
    return {
      level: 'moderate',
      label: 'Moderate',
      shortAdvice:
        'Acceptable for most people; sensitive individuals should limit prolonged roadside exertion.',
      textClass: 'text-amber-800',
      surfaceClass: 'bg-amber-50',
      borderClass: 'border-amber-200',
      accentHex: '#D97706',
    };
  }
  if (aqi <= 150) {
    return {
      level: 'sensitive',
      label: 'Unhealthy for Sensitive Groups',
      shortAdvice:
        'Children, elderly, and asthma households should shorten outdoor exertion and close street-facing windows.',
      textClass: 'text-orange-800',
      surfaceClass: 'bg-orange-50',
      borderClass: 'border-orange-200',
      accentHex: '#EA580C',
    };
  }
  if (aqi <= 200) {
    return {
      level: 'unhealthy',
      label: 'Unhealthy',
      shortAdvice:
        'Keep outdoor activity brief with N95 protection; run indoor air filtration and avoid dry sweeping.',
      textClass: 'text-rose-800',
      surfaceClass: 'bg-rose-50',
      borderClass: 'border-rose-200',
      accentHex: '#E11D48',
    };
  }
  if (aqi <= 300) {
    return {
      level: 'very_unhealthy',
      label: 'Very Unhealthy',
      shortAdvice:
        'Severe smog conditions. Move exercise indoors, seal drafts, and run HEPA filtration continuously.',
      textClass: 'text-purple-900',
      surfaceClass: 'bg-purple-50',
      borderClass: 'border-purple-200',
      accentHex: '#7E22CE',
    };
  }
  return {
    level: 'hazardous',
    label: 'Hazardous',
    shortAdvice:
      'Health emergency smog level. Avoid all non-essential outdoor exposure and maintain a clean-air room.',
    textClass: 'text-red-950',
    surfaceClass: 'bg-red-100',
    borderClass: 'border-red-300',
    accentHex: '#991B1B',
  };
}

/** Computes the exceedance ratio of a pollutant measurement relative to WHO 24-hour limits. */
export function computeWhoRatio(
  pollutant: keyof typeof WHO_24H_GUIDELINES,
  value: number
): number {
  const limit = WHO_24H_GUIDELINES[pollutant];
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Number((value / limit).toFixed(1));
}
