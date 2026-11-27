import { Check, ClipboardCopy, Share2, Sparkles } from 'lucide-react';
import React, { useState } from 'react';
import {
  buildCommunityBulletin,
  buildShareableRoutineText,
} from '../domain/airQuality';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  TailoredActionPlan,
} from '../types/airQuality';

interface ActionPlanSectionProps {
  snapshot: AirQualitySnapshot | null;
  profile: HouseholdProfile;
  plan: TailoredActionPlan | null;
  isLoading: boolean;
  error: string | null;
  onGenerate: () => void;
}

export const ActionPlanSection: React.FC<ActionPlanSectionProps> = ({
  snapshot,
  profile,
  plan,
  isLoading,
  error,
  onGenerate,
}) => {
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const handleCopyBulletin = async () => {
    if (!snapshot) return;
    const text = buildCommunityBulletin(snapshot, profile, plan);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleShareRoutine = async () => {
    if (!snapshot || !plan) return;
    const shareText = buildShareableRoutineText(snapshot, plan);
    const shareTitle = `VayuCare Family Routine — ${snapshot.location.name}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: typeof window !== 'undefined' ? window.location.href : undefined,
        });
        setShareFeedback('Shared with family');
        setTimeout(() => setShareFeedback(null), 2500);
        return;
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setShareFeedback('Routine summary copied to share');
      setTimeout(() => setShareFeedback(null), 2500);
    } catch {
      setShareFeedback('Sharing unavailable in this browser');
      setTimeout(() => setShareFeedback(null), 2500);
    }
  };

  const priorityLabel: Record<'essential' | 'recommended' | 'optional', string> = {
    essential: 'Essential',
    recommended: 'Recommended',
    optional: 'Optional',
  };

  const costLabel: Record<'free' | 'low_cost' | 'equipment', string> = {
    free: 'No-cost habit',
    low_cost: 'Low-cost DIY',
    equipment: 'Equipment',
  };

  return (
    <section
      id="action-plan"
      aria-labelledby="action-plan-heading"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="action-plan-heading"
            className="font-display text-2xl font-semibold text-slate-900"
          >
            GenAI Low-Emission Daily Routine &amp; Indoor Hacks
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Generated from live {snapshot?.location.name ?? 'city'} AQI telemetry and your household context.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {snapshot && plan && (
            <button
              type="button"
              onClick={() => void handleShareRoutine()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <Share2 aria-hidden="true" className="h-4 w-4 text-teal-700" />
              {shareFeedback ?? 'Share Routine'}
            </button>
          )}

          {snapshot && (
            <button
              type="button"
              onClick={handleCopyBulletin}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              {copied ? (
                <>
                  <Check aria-hidden="true" className="h-4 w-4 text-emerald-700" />
                  Bulletin Copied
                </>
              ) : (
                <>
                  <ClipboardCopy aria-hidden="true" className="h-4 w-4" />
                  Copy Family Bulletin
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onGenerate}
            disabled={isLoading || !snapshot}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <Sparkles aria-hidden="true" className="h-4 w-4" />
            {isLoading
              ? 'Tailoring Routine…'
              : plan
                ? 'Regenerate Plan'
                : 'Generate Tailored Plan'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          {error}
        </div>
      )}

      {isLoading && (
        <div aria-busy="true" className="mt-6 space-y-4">
          <div className="h-20 animate-pulse rounded-lg bg-slate-100" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="h-44 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-44 animate-pulse rounded-lg bg-slate-100" />
          </div>
        </div>
      )}

      {!isLoading && !plan && !error && (
        <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-6 text-center">
          <p className="text-sm font-medium text-slate-900">
            Ready to build a smog survival plan for your household
          </p>
          <p className="mx-auto mt-1 max-w-xl text-xs text-slate-600">
            Select your family profile above and click “Generate Tailored Plan” to receive time-slotted routines, indoor filtration hacks, and low-emission swaps with quantified impact.
          </p>
          <button
            type="button"
            onClick={onGenerate}
            disabled={!snapshot}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
          >
            Generate Tailored Plan
          </button>
        </div>
      )}

      {!isLoading && plan && (
        <div aria-live="polite" className="mt-6 space-y-8">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              {plan.headline}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {plan.riskSummary}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-slate-900">Mask Guidance:</span>{' '}
                <span className="text-slate-700">{plan.maskGuidance}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-900">Ventilation Directive:</span>{' '}
                <span className="text-slate-700">{plan.ventilationDirective}</span>
              </div>
            </div>
          </div>

          {/* 1. Daily Routine */}
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              01. Low-Emission Daily Routine
            </h3>
            <div className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200">
              {plan.dailyRoutine.map((step, idx) => (
                <div
                  key={`${step.timeWindow}-${idx}`}
                  className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-12 sm:items-start"
                >
                  <div className="sm:col-span-3">
                    <div className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                      {step.timeWindow}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {priorityLabel[step.priority]} · {step.activity}
                    </div>
                  </div>
                  <div className="sm:col-span-5 text-sm text-slate-800">
                    {step.recommendation}
                  </div>
                  <div className="sm:col-span-4 text-xs text-teal-800">
                    <span className="font-semibold">Direct impact:</span> {step.directImpact}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Indoor Air Hacks */}
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              02. Indoor Air Quality Hacks
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
              {plan.indoorHacks.map((hack, idx) => (
                <div
                  key={`${hack.title}-${idx}`}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div>
                    <div className="text-xs text-slate-500">
                      {costLabel[hack.costTier]} ·{' '}
                      <span className="font-mono tabular-nums font-semibold text-teal-800">
                        -{hack.estimatedPm25DropPct}% indoor PM2.5
                      </span>
                    </div>
                    <h4 className="mt-1.5 font-display text-sm font-semibold text-slate-900">
                      {hack.title}
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                      {hack.howTo}
                    </p>
                  </div>
                  <p className="mt-3 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Why it works:</span>{' '}
                    {hack.directImpact}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Sustainable Alternatives */}
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              03. Sustainable Community Alternatives
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
              {plan.sustainableAlternatives.map((alt, idx) => (
                <div
                  key={`${alt.lowEmissionSwap}-${idx}`}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div>
                    <div className="text-xs text-slate-500">
                      Replace: {alt.currentHabit}
                    </div>
                    <h4 className="mt-1.5 font-display text-sm font-semibold text-slate-900">
                      {alt.lowEmissionSwap}
                    </h4>
                    <p className="mt-2 text-xs text-teal-800">
                      <span className="font-semibold">Direct impact:</span> {alt.directImpact}
                    </p>
                  </div>
                  <p className="mt-3 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Community effect:</span>{' '}
                    {alt.communityBenefit}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-4 text-sm text-slate-800">
            <span className="font-semibold text-teal-950">Direct Impact Summary:</span>{' '}
            {plan.impactExplanation}
          </div>
        </div>
      )}
    </section>
  );
};
