export type AqiCategoryLevel =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'very_unhealthy'
  | 'hazardous';

export interface AqiClassification {
  level: AqiCategoryLevel;
  label: string;
  shortAdvice: string;
  textClass: string;
  surfaceClass: string;
  borderClass: string;
  accentHex: string;
}

export interface LocationOption {
  id: string;
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface HourlyAirReading {
  time: string;
  usAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  windSpeedKmh: number;
  temperatureC: number;
}

export interface CurrentAirTelemetry {
  observedAt: string;
  usAqi: number;
  europeanAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  o3: number;
  co: number;
  uvIndex: number;
  dust: number;
  temperatureC: number;
  humidityPct: number;
  windSpeedKmh: number;
}

export interface TimeWindowInsight {
  startHourLabel: string;
  endHourLabel: string;
  avgAqi: number;
  avgPm25: number;
}

export interface DailyAirTrend {
  date: string;
  dateLabel: string;
  avgAqi: number;
  maxAqi: number;
  minAqi: number;
  avgPm25: number;
  maxPm25: number;
}

export interface AirQualitySnapshot {
  location: LocationOption;
  current: CurrentAirTelemetry;
  hourly: HourlyAirReading[];
  dailyHistory: DailyAirTrend[];
  bestVentilationWindow: TimeWindowInsight;
  peakSmogWindow: TimeWindowInsight;
  winterInversionRisk: 'low' | 'moderate' | 'high';
  fetchedAt: string;
  source: string;
}

export type HouseholdVulnerability =
  | 'general'
  | 'children'
  | 'elderly'
  | 'asthma_respiratory'
  | 'pregnant';

export type CommuteMode =
  | 'car_petrol'
  | 'two_wheeler'
  | 'public_transit'
  | 'walk_cycle'
  | 'work_from_home';

export type HomeVentilation =
  | 'hepa_purifier'
  | 'cross_ventilation'
  | 'ac_recirculate'
  | 'drafty_windows';

export type CookingFuel =
  | 'induction_electric'
  | 'lpg_piped_gas'
  | 'biomass_wood';

export interface HouseholdProfile {
  householdSize: number;
  vulnerability: HouseholdVulnerability;
  commuteMode: CommuteMode;
  homeSetup: HomeVentilation;
  cookingFuel: CookingFuel;
  outdoorMinutesPerDay: number;
}

export interface RoutineStep {
  timeWindow: string;
  activity: string;
  recommendation: string;
  directImpact: string;
  priority: 'essential' | 'recommended' | 'optional';
}

export interface IndoorHack {
  title: string;
  howTo: string;
  costTier: 'free' | 'low_cost' | 'equipment';
  estimatedPm25DropPct: number;
  directImpact: string;
}

export interface SustainableAlternative {
  currentHabit: string;
  lowEmissionSwap: string;
  directImpact: string;
  communityBenefit: string;
}

export interface TailoredActionPlan {
  headline: string;
  riskSummary: string;
  maskGuidance: string;
  ventilationDirective: string;
  dailyRoutine: RoutineStep[];
  indoorHacks: IndoorHack[];
  sustainableAlternatives: SustainableAlternative[];
  impactExplanation: string;
  generatedAt: string;
}

export interface ImpactActionOption {
  id: string;
  category: 'routine' | 'indoor' | 'sustainable';
  title: string;
  description: string;
  indoorPm25ReductionPct: number;
  personalExposureReductionPct: number;
  co2AvoidedKgPerDay: number;
  directImpactReason: string;
}

export interface ImpactCalculationResult {
  ambientPm25: number;
  baselineIndoorPm25: number;
  projectedIndoorPm25: number;
  totalExposureReductionPct: number;
  co2AvoidedKgPerDay: number;
  monthlyCo2AvoidedKg: number;
  activeActionsCount: number;
}

export interface AdvisorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
