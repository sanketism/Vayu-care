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

function writeStorageJson<T>(key: string, value: T): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function readStorageJson<T>(key: string): T | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Computes a stable coordinate key used to cache location telemetry and plans offline. */
export function locationStorageKey(
  loc: Pick<LocationOption, 'latitude' | 'longitude'>
): string {
  return `${loc.latitude.toFixed(2)}_${loc.longitude.toFixed(2)}`;
}

/** Saves a location's air quality snapshot and updates the last selected city offline. */
export function saveCachedSnapshot(snapshot: AirQualitySnapshot): void {
  writeStorageJson(
    `${SNAPSHOT_PREFIX}${locationStorageKey(snapshot.location)}`,
    snapshot
  );
  writeStorageJson(LAST_LOCATION_KEY, snapshot.location);
}

/** Loads the cached air quality snapshot for a given coordinate pair. */
export function loadCachedSnapshot(
  loc: Pick<LocationOption, 'latitude' | 'longitude'>
): AirQualitySnapshot | null {
  return readStorageJson<AirQualitySnapshot>(
    `${SNAPSHOT_PREFIX}${locationStorageKey(loc)}`
  );
}

/** Saves the user's most recently selected monitoring city. */
export function saveLastLocation(loc: LocationOption): void {
  writeStorageJson(LAST_LOCATION_KEY, loc);
}

/** Loads the user's most recently selected monitoring city. */
export function loadLastLocation(): LocationOption | null {
  return readStorageJson<LocationOption>(LAST_LOCATION_KEY);
}

/** Saves the household context profile to local storage. */
export function saveCachedProfile(profile: HouseholdProfile): void {
  writeStorageJson(PROFILE_KEY, profile);
}

/** Loads the persisted household context profile if present. */
export function loadCachedProfile(): HouseholdProfile | null {
  return readStorageJson<HouseholdProfile>(PROFILE_KEY);
}

/** Caches a generated AI action plan for offline access per location. */
export function saveCachedActionPlan(
  loc: Pick<LocationOption, 'latitude' | 'longitude'>,
  plan: TailoredActionPlan
): void {
  writeStorageJson(`${PLAN_PREFIX}${locationStorageKey(loc)}`, plan);
}

/** Loads a previously generated AI action plan for a given location. */
export function loadCachedActionPlan(
  loc: Pick<LocationOption, 'latitude' | 'longitude'>
): TailoredActionPlan | null {
  return readStorageJson<TailoredActionPlan>(
    `${PLAN_PREFIX}${locationStorageKey(loc)}`
  );
}
