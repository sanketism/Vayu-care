import { useCallback, useEffect, useState } from 'react';
import { buildTelemetryPayload, PRESET_CITIES } from '../domain/airQuality';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  LocationOption,
  TailoredActionPlan,
} from '../types/airQuality';
import {
  loadCachedActionPlan,
  loadCachedProfile,
  loadCachedSnapshot,
  loadLastLocation,
  saveCachedActionPlan,
  saveCachedProfile,
  saveCachedSnapshot,
  saveLastLocation,
} from '../utils/offlineStorage';

const DEFAULT_PROFILE: HouseholdProfile = {
  householdSize: 4,
  vulnerability: 'children',
  commuteMode: 'public_transit',
  homeSetup: 'cross_ventilation',
  cookingFuel: 'lpg_piped_gas',
  outdoorMinutesPerDay: 60,
};

/**
 * Manages active location, live/cached air quality telemetry, household profile
 * persistence, and Gemini tailored action plan generation.
 */
export function useAirQualitySession(isOnline: boolean) {
  const [location, setLocation] = useState<LocationOption>(
    () => loadLastLocation() ?? { ...PRESET_CITIES[0] }
  );
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(() =>
    loadCachedSnapshot(loadLastLocation() ?? PRESET_CITIES[0])
  );
  const [isUsingCachedSnapshot, setIsUsingCachedSnapshot] = useState(false);
  const [isLoadingAqi, setIsLoadingAqi] = useState(true);
  const [aqiError, setAqiError] = useState<string | null>(null);

  const [profile, setProfile] = useState<HouseholdProfile>(
    () => loadCachedProfile() ?? DEFAULT_PROFILE
  );

  const [actionPlan, setActionPlan] = useState<TailoredActionPlan | null>(() =>
    loadCachedActionPlan(loadLastLocation() ?? PRESET_CITIES[0])
  );
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const loadAirQuality = useCallback(async (target: LocationOption) => {
    setIsLoadingAqi(true);
    setAqiError(null);

    const cached = loadCachedSnapshot(target);
    if (cached) {
      setSnapshot(cached);
    }

    try {
      const params = new URLSearchParams({
        lat: String(target.latitude),
        lon: String(target.longitude),
        name: target.name,
        country: target.country,
      });
      if (target.admin1) params.set('admin1', target.admin1);
      if (target.timezone) params.set('timezone', target.timezone);

      const res = await fetch(`/api/air-quality?${params.toString()}`);
      const data = (await res.json()) as AirQualitySnapshot & { error?: string };

      if (!res.ok) {
        throw new Error(
          data.error || 'Failed to fetch live air quality readings.'
        );
      }

      setSnapshot(data);
      saveCachedSnapshot(data);
      setIsUsingCachedSnapshot(false);
    } catch (err) {
      if (cached) {
        setSnapshot(cached);
        setIsUsingCachedSnapshot(true);
      } else {
        setAqiError(
          err instanceof Error ? err.message : 'Unable to fetch air quality data.'
        );
      }
    } finally {
      setIsLoadingAqi(false);
    }
  }, []);

  useEffect(() => {
    void loadAirQuality(location);
  }, [location, loadAirQuality]);

  useEffect(() => {
    if (isOnline && isUsingCachedSnapshot) {
      void loadAirQuality(location);
    }
  }, [isOnline, isUsingCachedSnapshot, location, loadAirQuality]);

  const handleProfileChange = useCallback((next: HouseholdProfile) => {
    setProfile(next);
    saveCachedProfile(next);
  }, []);

  const handleSelectLocation = useCallback((nextLoc: LocationOption) => {
    setLocation(nextLoc);
    saveLastLocation(nextLoc);
    setActionPlan(loadCachedActionPlan(nextLoc));
    setPlanError(null);
  }, []);

  const handleGenerateActionPlan = useCallback(async () => {
    if (!snapshot || isGeneratingPlan) return;
    if (!isOnline) {
      setPlanError(
        'Offline mode active: connecting to Gemini requires an internet connection. Your last saved plan for this city remains visible below.'
      );
      return;
    }

    setIsGeneratingPlan(true);
    setPlanError(null);

    try {
      const response = await fetch('/api/ai/action-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...buildTelemetryPayload(snapshot),
          profile,
        }),
      });

      const data = (await response.json()) as TailoredActionPlan & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate AI action plan.');
      }

      setActionPlan(data);
      saveCachedActionPlan(snapshot.location, data);
      const section = document.getElementById('action-plan');
      section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : 'AI plan generation failed.'
      );
    } finally {
      setIsGeneratingPlan(false);
    }
  }, [snapshot, isGeneratingPlan, isOnline, profile]);

  return {
    location,
    snapshot,
    isUsingCachedSnapshot,
    isLoadingAqi,
    aqiError,
    profile,
    actionPlan,
    isGeneratingPlan,
    planError,
    refreshAirQuality: () => loadAirQuality(location),
    handleProfileChange,
    handleSelectLocation,
    handleGenerateActionPlan,
  };
}
