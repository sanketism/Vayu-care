import type {
  AirQualitySnapshot,
  HouseholdProfile,
  LocationOption,
  TailoredActionPlan,
} from '../types/airQuality';

const SNAPSHOT_PREFIX = 'vayucare_snapshot_v1_';
const PLAN_PREFIX = 'vayucare_plan_v1_';
const PROFILE_KEY = 'vayucare_profile_v1';
const LAST_LOCATION_KEY = 'vayucare_last_location_v1';

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function locationStorageKey(loc: Pick<LocationOption, 'latitude' | 'longitude'>): string {
  return `${loc.latitude.toFixed(2)}_${loc.longitude.toFixed(2)}`;
}

export function saveCachedSnapshot(snapshot: AirQualitySnapshot): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const key = `${SNAPSHOT_PREFIX}${locationStorageKey(snapshot.location)}`;
    storage.setItem(key, JSON.stringify(snapshot));
    storage.setItem(LAST_LOCATION_KEY, JSON.stringify(snapshot.location));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadCachedSnapshot(
  loc: Pick<LocationOption, 'latitude' | 'longitude'>
): AirQualitySnapshot | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${SNAPSHOT_PREFIX}${locationStorageKey(loc)}`);
    if (!raw) return null;
    return JSON.parse(raw) as AirQualitySnapshot;
  } catch {
    return null;
  }
}

export function saveLastLocation(loc: LocationOption): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(LAST_LOCATION_KEY, JSON.stringify(loc));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLastLocation(): LocationOption | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(LAST_LOCATION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocationOption;
  } catch {
    return null;
  }
}

export function saveCachedProfile(profile: HouseholdProfile): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedProfile(): HouseholdProfile | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as HouseholdProfile;
  } catch {
    return null;
  }
}

export function saveCachedActionPlan(
  loc: Pick<LocationOption, 'latitude' | 'longitude'>,
  plan: TailoredActionPlan
): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const key = `${PLAN_PREFIX}${locationStorageKey(loc)}`;
    storage.setItem(key, JSON.stringify(plan));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedActionPlan(
  loc: Pick<LocationOption, 'latitude' | 'longitude'>
): TailoredActionPlan | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${PLAN_PREFIX}${locationStorageKey(loc)}`);
    if (!raw) return null;
    return JSON.parse(raw) as TailoredActionPlan;
  } catch {
    return null;
  }
}
