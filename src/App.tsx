import { useCallback, useEffect, useState } from 'react';
import { ActionPlanSection } from './components/ActionPlanSection';
import { AdvisorChat } from './components/AdvisorChat';
import { AqiDashboard } from './components/AqiDashboard';
import { HouseholdProfilePanel } from './components/HouseholdProfilePanel';
import { ImpactSimulator } from './components/ImpactSimulator';
import { LocationToolbar } from './components/LocationToolbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TopNav } from './components/TopNav';
import { PRESET_CITIES } from './domain/airQuality';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  LocationOption,
  TailoredActionPlan,
} from './types/airQuality';
import {
  loadCachedActionPlan,
  loadCachedProfile,
  loadCachedSnapshot,
  loadLastLocation,
  saveCachedActionPlan,
  saveCachedProfile,
  saveCachedSnapshot,
  saveLastLocation,
} from './utils/offlineStorage';

const DEFAULT_PROFILE: HouseholdProfile = {
  householdSize: 4,
  vulnerability: 'children',
  commuteMode: 'public_transit',
  homeSetup: 'cross_ventilation',
  cookingFuel: 'lpg_piped_gas',
  outdoorMinutesPerDay: 60,
};

export default function App() {
  const isOnline = useOnlineStatus();

  const [location, setLocation] = useState<LocationOption>(
    () => loadLastLocation() ?? { ...PRESET_CITIES[0] }
  );
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(() =>
    loadCachedSnapshot(loadLastLocation() ?? PRESET_CITIES[0])
  );
  const [isUsingCachedSnapshot, setIsUsingCachedSnapshot] = useState<boolean>(false);
  const [isLoadingAqi, setIsLoadingAqi] = useState<boolean>(true);
  const [aqiError, setAqiError] = useState<string | null>(null);

  const [profile, setProfile] = useState<HouseholdProfile>(
    () => loadCachedProfile() ?? DEFAULT_PROFILE
  );

  const [actionPlan, setActionPlan] = useState<TailoredActionPlan | null>(() =>
    loadCachedActionPlan(loadLastLocation() ?? PRESET_CITIES[0])
  );
  const [isGeneratingPlan, setIsGeneratingPlan] = useState<boolean>(false);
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
        throw new Error(data.error || 'Failed to fetch live air quality readings.');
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

  const handleProfileChange = (next: HouseholdProfile) => {
    setProfile(next);
    saveCachedProfile(next);
  };

  const handleGenerateActionPlan = async () => {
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
  };

  const handleSelectLocation = (nextLoc: LocationOption) => {
    setLocation(nextLoc);
    saveLastLocation(nextLoc);
    setActionPlan(loadCachedActionPlan(nextLoc));
    setPlanError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-teal-800 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <TopNav
        onGeneratePlan={() => void handleGenerateActionPlan()}
        isGeneratingPlan={isGeneratingPlan}
      />

      <OfflineIndicator
        isShowingCachedSnapshot={isUsingCachedSnapshot}
        cachedTimestamp={snapshot?.fetchedAt}
      />

      <LocationToolbar
        activeLocation={location}
        onSelectLocation={handleSelectLocation}
        onRefresh={() => void loadAirQuality(location)}
        isLoading={isLoadingAqi}
      />

      <main
        id="main-content"
        className="mx-auto max-w-[1320px] space-y-8 px-4 py-8 sm:px-6 lg:px-8"
      >
        <AqiDashboard
          snapshot={snapshot}
          isLoading={isLoadingAqi}
          error={aqiError}
          onRetry={() => void loadAirQuality(location)}
        />

        <HouseholdProfilePanel
          profile={profile}
          onChange={handleProfileChange}
          currentUsAqi={snapshot?.current.usAqi ?? 0}
          currentPm25={snapshot?.current.pm25 ?? 0}
        />

        <ActionPlanSection
          snapshot={snapshot}
          profile={profile}
          plan={actionPlan}
          isLoading={isGeneratingPlan}
          error={planError}
          onGenerate={() => void handleGenerateActionPlan()}
        />

        <ImpactSimulator
          ambientPm25={snapshot?.current.pm25 ?? 45}
          cityName={snapshot?.location.name ?? location.name}
        />

        <AdvisorChat snapshot={snapshot} profile={profile} />
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            VayuCare Urban Air Quality Assistant · Built for families &amp; communities navigating winter smog.
          </p>
          <p>
            Live atmospheric data via Open-Meteo CAMS · Health benchmarks per WHO 2021 Air Quality Guidelines.
          </p>
        </div>
      </footer>
    </div>
  );
}
