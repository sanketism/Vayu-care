import type {
  AirQualitySnapshot,
  AqiClassification,
  DailyAirTrend,
  HouseholdProfile,
  HourlyAirReading,
  ImpactActionOption,
  ImpactCalculationResult,
  TailoredActionPlan,
  TimeWindowInsight,
} from '../types/airQuality';

export const WHO_24H_GUIDELINES = {
  pm25: 15,
  pm10: 45,
  no2: 25,
  so2: 40,
  o3: 100,
} as const;

export const PRESET_CITIES = [
  {
    id: 'delhi-in',
    name: 'New Delhi',
    admin1: 'Delhi',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata',
  },
  {
    id: 'lahore-pk',
    name: 'Lahore',
    admin1: 'Punjab',
    country: 'Pakistan',
    latitude: 31.5497,
    longitude: 74.3436,
    timezone: 'Asia/Karachi',
  },
  {
    id: 'beijing-cn',
    name: 'Beijing',
    admin1: 'Beijing',
    country: 'China',
    latitude: 39.9042,
    longitude: 116.4074,
    timezone: 'Asia/Shanghai',
  },
  {
    id: 'london-gb',
    name: 'London',
    admin1: 'England',
    country: 'United Kingdom',
    latitude: 51.5074,
    longitude: -0.1278,
    timezone: 'Europe/London',
  },
  {
    id: 'los-angeles-us',
    name: 'Los Angeles',
    admin1: 'California',
    country: 'United States',
    latitude: 34.0522,
    longitude: -118.2437,
    timezone: 'America/Los_Angeles',
  },
] as const;

export const IMPACT_ACTIONS: ImpactActionOption[] = [
  {
    id: 'hepa_filtration',
    category: 'indoor',
    title: 'Run HEPA purifier or DIY Corsi-Rosenthal box (8h)',
    description: 'Clean air delivery in primary bedroom and living zone during evening smog buildup.',
    indoorPm25ReductionPct: 52,
    personalExposureReductionPct: 32,
    co2AvoidedKgPerDay: 0,
    directImpactReason:
      'Captures fine PM2.5 soot indoors where winter inversions trap pollutants overnight.',
  },
  {
    id: 'wet_mopping',
    category: 'indoor',
    title: 'Wet-mop floors & seal window drafts',
    description: 'Replace dry sweeping with damp microfiber mopping and weather-strip door gaps.',
    indoorPm25ReductionPct: 18,
    personalExposureReductionPct: 12,
    co2AvoidedKgPerDay: 0.1,
    directImpactReason:
      'Prevents settled toxic dust from resuspending into children’s breathing height (0.5–1.2m).',
  },
  {
    id: 'induction_cooking',
    category: 'sustainable',
    title: 'Switch indoor cooking to induction or electric kettle',
    description: 'Eliminate open gas/biomass flame combustion and run kitchen exhaust during peak frying.',
    indoorPm25ReductionPct: 24,
    personalExposureReductionPct: 16,
    co2AvoidedKgPerDay: 1.4,
    directImpactReason:
      'Cuts indoor NO2 and ultrafine cooking aerosols while avoiding direct fossil combustion.',
  },
  {
    id: 'transit_commute',
    category: 'sustainable',
    title: 'Replace solo petrol car/two-wheeler trip with Metro or carpool',
    description: 'Shift a 12 km daily urban commute to electric rail, bus transit, or shared EV.',
    indoorPm25ReductionPct: 0,
    personalExposureReductionPct: 18,
    co2AvoidedKgPerDay: 2.8,
    directImpactReason:
      'Removes tailpipe NOx and brake dust at street level while cutting personal roadside exposure.',
  },
  {
    id: 'afternoon_window',
    category: 'routine',
    title: 'Move outdoor errands & ventilation to afternoon mixing hours',
    description: 'Schedule walks and brief 15-minute cross-ventilation when solar warmth lifts smog.',
    indoorPm25ReductionPct: 14,
    personalExposureReductionPct: 22,
    co2AvoidedKgPerDay: 0,
    directImpactReason:
      'Avoids morning & late-evening thermal inversion peaks when ground-level PM2.5 is 2–3× higher.',
  },
  {
    id: 'n95_commute',
    category: 'routine',
    title: 'Wear well-fitted N95/FFP2 respirator outdoors on high-AQI days',
    description: 'Use dual-strap nose-pin respirator whenever US AQI exceeds 150.',
    indoorPm25ReductionPct: 0,
    personalExposureReductionPct: 28,
    co2AvoidedKgPerDay: 0,
    directImpactReason:
      'Filters ≥95% of 0.3–2.5 µm winter smog particles compared to ~20% for cloth or loose surgical masks.',
  },
];

export function classifyUsAqi(rawAqi: number): AqiClassification {
  const aqi = Number.isFinite(rawAqi) ? Math.max(0, Math.round(rawAqi)) : 0;

  if (aqi <= 50) {
    return {
      level: 'good',
      label: 'Good',
      shortAdvice: 'Air quality is clean. Ideal window for natural cross-ventilation and outdoor play.',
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
      shortAdvice: 'Acceptable for most people; sensitive individuals should limit prolonged roadside exertion.',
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
      shortAdvice: 'Children, elderly, and asthma households should shorten outdoor exertion and close street-facing windows.',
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
      shortAdvice: 'Keep outdoor activity brief with N95 protection; run indoor air filtration and avoid dry sweeping.',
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
      shortAdvice: 'Severe smog conditions. Move exercise indoors, seal drafts, and run HEPA filtration continuously.',
      textClass: 'text-purple-900',
      surfaceClass: 'bg-purple-50',
      borderClass: 'border-purple-200',
      accentHex: '#7E22CE',
    };
  }
  return {
    level: 'hazardous',
    label: 'Hazardous',
    shortAdvice: 'Health emergency smog level. Avoid all non-essential outdoor exposure and maintain a clean-air room.',
    textClass: 'text-red-950',
    surfaceClass: 'bg-red-100',
    borderClass: 'border-red-300',
    accentHex: '#991B1B',
  };
}

export function computeWhoRatio(
  pollutant: keyof typeof WHO_24H_GUIDELINES,
  value: number
): number {
  const limit = WHO_24H_GUIDELINES[pollutant];
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Number((value / limit).toFixed(1));
}

export function formatHourLabel(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    const match = isoString.match(/T(\d{2}:\d{2})/);
    return match ? match[1] : isoString;
  }
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function analyzeHourlyWindows(hourly: HourlyAirReading[]): {
  bestVentilationWindow: TimeWindowInsight;
  peakSmogWindow: TimeWindowInsight;
  winterInversionRisk: 'low' | 'moderate' | 'high';
} {
  const windowData = hourly.slice(0, 24);
  if (windowData.length === 0) {
    const emptyWindow: TimeWindowInsight = {
      startHourLabel: '1:00 PM',
      endHourLabel: '4:00 PM',
      avgAqi: 0,
      avgPm25: 0,
    };
    return {
      bestVentilationWindow: emptyWindow,
      peakSmogWindow: emptyWindow,
      winterInversionRisk: 'low',
    };
  }

  const span = Math.min(3, windowData.length);
  let bestAvgPm25 = Number.POSITIVE_INFINITY;
  let peakAvgPm25 = Number.NEGATIVE_INFINITY;
  let bestIdx = 0;
  let peakIdx = 0;

  for (let i = 0; i <= windowData.length - span; i++) {
    const slice = windowData.slice(i, i + span);
    const avgPm25 = slice.reduce((acc, item) => acc + item.pm25, 0) / span;
    if (avgPm25 < bestAvgPm25) {
      bestAvgPm25 = avgPm25;
      bestIdx = i;
    }
    if (avgPm25 > peakAvgPm25) {
      peakAvgPm25 = avgPm25;
      peakIdx = i;
    }
  }

  const buildInsight = (startIndex: number): TimeWindowInsight => {
    const slice = windowData.slice(startIndex, startIndex + span);
    const avgAqi = Math.round(
      slice.reduce((acc, item) => acc + item.usAqi, 0) / slice.length
    );
    const avgPm25 = Number(
      (slice.reduce((acc, item) => acc + item.pm25, 0) / slice.length).toFixed(1)
    );
    const last = slice[slice.length - 1];
    return {
      startHourLabel: formatHourLabel(slice[0].time),
      endHourLabel: formatHourLabel(last.time),
      avgAqi,
      avgPm25,
    };
  };

  const avgWind =
    windowData.reduce((acc, item) => acc + item.windSpeedKmh, 0) /
    windowData.length;
  const maxPm25 = Math.max(...windowData.map((d) => d.pm25));
  const minPm25 = Math.min(...windowData.map((d) => d.pm25));
  const diurnalSwing = maxPm25 - minPm25;

  let winterInversionRisk: 'low' | 'moderate' | 'high' = 'low';
  if ((maxPm25 >= 75 && avgWind < 10) || (diurnalSwing >= 45 && avgWind < 12)) {
    winterInversionRisk = 'high';
  } else if (maxPm25 >= 35 || avgWind < 12) {
    winterInversionRisk = 'moderate';
  }

  return {
    bestVentilationWindow: buildInsight(bestIdx),
    peakSmogWindow: buildInsight(peakIdx),
    winterInversionRisk,
  };
}

export function calculateHouseholdRiskScore(
  usAqi: number,
  pm25: number,
  profile: HouseholdProfile
): {
  score: number;
  tier: 'Low' | 'Elevated' | 'High' | 'Critical';
  reason: string;
} {
  let base = Math.min(60, Math.round((Math.max(0, usAqi) / 350) * 60));

  const vulnerabilityWeight: Record<HouseholdProfile['vulnerability'], number> = {
    general: 0,
    children: 15,
    elderly: 16,
    pregnant: 15,
    asthma_respiratory: 22,
  };

  const commuteWeight: Record<HouseholdProfile['commuteMode'], number> = {
    work_from_home: -5,
    car_petrol: 4,
    public_transit: 6,
    two_wheeler: 14,
    walk_cycle: 12,
  };

  const homeWeight: Record<HouseholdProfile['homeSetup'], number> = {
    hepa_purifier: -10,
    ac_recirculate: -2,
    cross_ventilation: 6,
    drafty_windows: 12,
  };

  const cookingWeight: Record<HouseholdProfile['cookingFuel'], number> = {
    induction_electric: -3,
    lpg_piped_gas: 4,
    biomass_wood: 14,
  };

  const outdoorFactor = Math.min(
    10,
    Math.round((Math.max(0, profile.outdoorMinutesPerDay) / 180) * 10)
  );

  const rawScore =
    base +
    vulnerabilityWeight[profile.vulnerability] +
    commuteWeight[profile.commuteMode] +
    homeWeight[profile.homeSetup] +
    cookingWeight[profile.cookingFuel] +
    (pm25 > 35 ? outdoorFactor : Math.round(outdoorFactor / 2));

  const score = Math.max(5, Math.min(100, rawScore));

  let tier: 'Low' | 'Elevated' | 'High' | 'Critical' = 'Low';
  if (score >= 75) tier = 'Critical';
  else if (score >= 52) tier = 'High';
  else if (score >= 30) tier = 'Elevated';

  const reasons: string[] = [];
  if (usAqi > 150) reasons.push(`ambient US AQI is ${Math.round(usAqi)}`);
  if (profile.vulnerability !== 'general') {
    reasons.push('sensitive household members are present');
  }
  if (profile.homeSetup === 'drafty_windows') {
    reasons.push('unsealed drafts allow indoor PM2.5 infiltration');
  }
  if (profile.commuteMode === 'two_wheeler' || profile.commuteMode === 'walk_cycle') {
    reasons.push('open-air commuting elevates inhaled dose');
  }
  if (profile.cookingFuel === 'biomass_wood') {
    reasons.push('solid-fuel cooking compounds indoor particulate load');
  }

  return {
    score,
    tier,
    reason:
      reasons.length > 0
        ? `Risk driven by: ${reasons.join(', ')}.`
        : 'Current indoor protection and ambient readings keep exposure manageable.',
  };
}

export function calculateChoiceImpact(
  selectedActionIds: string[],
  ambientPm25: number
): ImpactCalculationResult {
  const safeAmbient = Math.max(0, Number.isFinite(ambientPm25) ? ambientPm25 : 0);
  // Typical unmitigated urban indoor infiltration factor during winter smog ~0.72
  const baselineIndoorPm25 = Number((safeAmbient * 0.72).toFixed(1));

  const selected = IMPACT_ACTIONS.filter((a) => selectedActionIds.includes(a.id));

  // Multiplicative indoor reduction prevents unrealistic >100% reduction
  let remainingIndoorFactor = 1;
  let personalReductionAccum = 0;
  let co2Avoided = 0;

  for (const action of selected) {
    if (action.indoorPm25ReductionPct > 0) {
      remainingIndoorFactor *= 1 - action.indoorPm25ReductionPct / 100;
    }
    personalReductionAccum += action.personalExposureReductionPct;
    co2Avoided += action.co2AvoidedKgPerDay;
  }

  const projectedIndoorPm25 = Number(
    Math.max(2, baselineIndoorPm25 * remainingIndoorFactor).toFixed(1)
  );
  const totalExposureReductionPct = Math.min(88, Math.round(personalReductionAccum * 0.85));

  return {
    ambientPm25: Number(safeAmbient.toFixed(1)),
    baselineIndoorPm25,
    projectedIndoorPm25,
    totalExposureReductionPct,
    co2AvoidedKgPerDay: Number(co2Avoided.toFixed(2)),
    monthlyCo2AvoidedKg: Number((co2Avoided * 30).toFixed(1)),
    activeActionsCount: selected.length,
  };
}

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

export function aggregateDailyHistory(
  times: string[],
  usAqis: (number | null)[],
  pm25s: (number | null)[],
  referenceTime?: string
): DailyAirTrend[] {
  const cutoffDate = referenceTime ? referenceTime.slice(0, 10) : undefined;
  const byDay = new Map<string, { aqis: number[]; pm25s: number[] }>();

  for (let i = 0; i < times.length; i++) {
    const timeStr = times[i];
    if (!timeStr) continue;
    const day = timeStr.slice(0, 10);
    if (cutoffDate && day > cutoffDate) continue;

    const aqiVal = usAqis[i];
    const pm25Val = pm25s[i];
    if (aqiVal == null && pm25Val == null) continue;

    let bucket = byDay.get(day);
    if (!bucket) {
      bucket = { aqis: [], pm25s: [] };
      byDay.set(day, bucket);
    }
    if (typeof aqiVal === 'number' && Number.isFinite(aqiVal)) {
      bucket.aqis.push(aqiVal);
    }
    if (typeof pm25Val === 'number' && Number.isFinite(pm25Val)) {
      bucket.pm25s.push(pm25Val);
    }
  }

  const sortedDays = Array.from(byDay.keys()).sort().slice(-7);
  return sortedDays.map((day) => {
    const bucket = byDay.get(day)!;
    const aqis = bucket.aqis.length > 0 ? bucket.aqis : [0];
    const pms = bucket.pm25s.length > 0 ? bucket.pm25s : [0];

    const avgAqi = Math.round(aqis.reduce((a, b) => a + b, 0) / aqis.length);
    const maxAqi = Math.round(Math.max(...aqis));
    const minAqi = Math.round(Math.min(...aqis));
    const avgPm25 = Number(
      (pms.reduce((a, b) => a + b, 0) / pms.length).toFixed(1)
    );
    const maxPm25 = Number(Math.max(...pms).toFixed(1));

    const parsed = new Date(`${day}T12:00:00Z`);
    const dateLabel = Number.isNaN(parsed.getTime())
      ? day
      : parsed.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        });

    return {
      date: day,
      dateLabel,
      avgAqi,
      maxAqi,
      minAqi,
      avgPm25,
      maxPm25,
    };
  });
}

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

