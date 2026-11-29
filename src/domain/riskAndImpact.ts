import type {
  HouseholdProfile,
  ImpactCalculationResult,
} from '../types/airQuality';
import { IMPACT_ACTIONS } from './constants';

const VULNERABILITY_WEIGHT: Record<HouseholdProfile['vulnerability'], number> = {
  general: 0,
  children: 15,
  elderly: 16,
  pregnant: 15,
  asthma_respiratory: 22,
};

const COMMUTE_WEIGHT: Record<HouseholdProfile['commuteMode'], number> = {
  work_from_home: -5,
  car_petrol: 4,
  public_transit: 6,
  two_wheeler: 14,
  walk_cycle: 12,
};

const HOME_WEIGHT: Record<HouseholdProfile['homeSetup'], number> = {
  hepa_purifier: -10,
  ac_recirculate: -2,
  cross_ventilation: 6,
  drafty_windows: 12,
};

const COOKING_WEIGHT: Record<HouseholdProfile['cookingFuel'], number> = {
  induction_electric: -3,
  lpg_piped_gas: 4,
  biomass_wood: 14,
};

/** Computes a deterministic 5–100 Household Exposure Risk Index from ambient AQI/PM2.5 and family context. */
export function calculateHouseholdRiskScore(
  usAqi: number,
  pm25: number,
  profile: HouseholdProfile
): {
  score: number;
  tier: 'Low' | 'Elevated' | 'High' | 'Critical';
  reason: string;
} {
  const base = Math.min(60, Math.round((Math.max(0, usAqi) / 350) * 60));

  const outdoorFactor = Math.min(
    10,
    Math.round((Math.max(0, profile.outdoorMinutesPerDay) / 180) * 10)
  );

  const rawScore =
    base +
    VULNERABILITY_WEIGHT[profile.vulnerability] +
    COMMUTE_WEIGHT[profile.commuteMode] +
    HOME_WEIGHT[profile.homeSetup] +
    COOKING_WEIGHT[profile.cookingFuel] +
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
  if (
    profile.commuteMode === 'two_wheeler' ||
    profile.commuteMode === 'walk_cycle'
  ) {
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

/**
 * Models multiplicative indoor PM2.5 reduction and cumulative CO2e savings
 * when a household adopts low-emission and filtration actions.
 */
export function calculateChoiceImpact(
  selectedActionIds: string[],
  ambientPm25: number
): ImpactCalculationResult {
  const safeAmbient = Math.max(0, Number.isFinite(ambientPm25) ? ambientPm25 : 0);
  // Typical unmitigated urban indoor infiltration factor during winter smog ~0.72
  const baselineIndoorPm25 = Number((safeAmbient * 0.72).toFixed(1));

  const selected = IMPACT_ACTIONS.filter((a) => selectedActionIds.includes(a.id));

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
  const totalExposureReductionPct = Math.min(
    88,
    Math.round(personalReductionAccum * 0.85)
  );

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
