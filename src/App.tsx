import { ActionPlanSection } from './components/ActionPlanSection';
import { AdvisorChat } from './components/AdvisorChat';
import { AqiDashboard } from './components/AqiDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HouseholdProfilePanel } from './components/HouseholdProfilePanel';
import { ImpactSimulator } from './components/ImpactSimulator';
import { LocationToolbar } from './components/LocationToolbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TopNav } from './components/TopNav';
import { useAirQualitySession } from './hooks/useAirQualitySession';
import { useOnlineStatus } from './hooks/useOnlineStatus';

export default function App() {
  const isOnline = useOnlineStatus();
  const {
    location,
    snapshot,
    isUsingCachedSnapshot,
    isLoadingAqi,
    aqiError,
    profile,
    actionPlan,
    isGeneratingPlan,
    planError,
    refreshAirQuality,
    handleProfileChange,
    handleSelectLocation,
    handleGenerateActionPlan,
  } = useAirQualitySession(isOnline);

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
        onRefresh={() => void refreshAirQuality()}
        isLoading={isLoadingAqi}
      />

      <main
        id="main-content"
        className="mx-auto max-w-[1320px] space-y-8 px-4 py-8 sm:px-6 lg:px-8"
      >
        <ErrorBoundary sectionName="Air Quality Telemetry Dashboard">
          <AqiDashboard
            snapshot={snapshot}
            isLoading={isLoadingAqi}
            error={aqiError}
            onRetry={() => void refreshAirQuality()}
          />
        </ErrorBoundary>

        <ErrorBoundary sectionName="Household Context Profile">
          <HouseholdProfilePanel
            profile={profile}
            onChange={handleProfileChange}
            currentUsAqi={snapshot?.current.usAqi ?? 0}
            currentPm25={snapshot?.current.pm25 ?? 0}
          />
        </ErrorBoundary>

        <ErrorBoundary sectionName="GenAI Action Plan">
          <ActionPlanSection
            snapshot={snapshot}
            profile={profile}
            plan={actionPlan}
            isLoading={isGeneratingPlan}
            error={planError}
            onGenerate={() => void handleGenerateActionPlan()}
          />
        </ErrorBoundary>

        <ErrorBoundary sectionName="Choice Impact Simulator">
          <ImpactSimulator
            ambientPm25={snapshot?.current.pm25 ?? 45}
            cityName={snapshot?.location.name ?? location.name}
          />
        </ErrorBoundary>

        <ErrorBoundary sectionName="Family Air Quality Advisor">
          <AdvisorChat snapshot={snapshot} profile={profile} />
        </ErrorBoundary>
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-4 py-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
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
