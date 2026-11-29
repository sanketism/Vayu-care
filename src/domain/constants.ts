import type { ImpactActionOption } from '../types/airQuality';

/** WHO 2021 24-hour / 8-hour air quality guideline limits (µg/m³). */
export const WHO_24H_GUIDELINES = {
  pm25: 15,
  pm10: 45,
  no2: 25,
  so2: 40,
  o3: 100,
} as const;

/** Quick-select urban monitoring presets covering major winter smog regions. */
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

/** Evidence-based household and community actions modeled in the Impact Simulator. */
export const IMPACT_ACTIONS: ImpactActionOption[] = [
  {
    id: 'hepa_filtration',
    category: 'indoor',
    title: 'Run HEPA purifier or DIY Corsi-Rosenthal box (8h)',
    description:
      'Clean air delivery in primary bedroom and living zone during evening smog buildup.',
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
    description:
      'Replace dry sweeping with damp microfiber mopping and weather-strip door gaps.',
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
    description:
      'Eliminate open gas/biomass flame combustion and run kitchen exhaust during peak frying.',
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
    description:
      'Shift a 12 km daily urban commute to electric rail, bus transit, or shared EV.',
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
    description:
      'Schedule walks and brief 15-minute cross-ventilation when solar warmth lifts smog.',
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
