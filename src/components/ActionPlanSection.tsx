import { Check, ClipboardCopy, Share2, Sparkles } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  buildCommunityBulletin,
  buildShareableRoutineText,
} from '../domain/airQuality';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  TailoredActionPlan,
} from '../types/airQuality';
import { ActionPlanCards } from './ActionPlanCards';

interface ActionPlanSectionProps {
  snapshot: AirQualitySnapshot | null;
  profile: HouseholdProfile;
  plan: TailoredActionPlan | null;
  isLoading: boolean;
  error: string | null;
  onGenerate: () => void;
}

/**
 * Orchestrates Gemini low-emission action plan generation, clipboard bulletin copying,
 * and Web Share API routine sharing with family members.
 */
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
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    };
  }, []);

  const scheduleShareReset = () => {
    if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    shareTimerRef.current = setTimeout(() => setShareFeedback(null), 2500);
  };

  const handleCopyBulletin = async () => {
    if (!snapshot) return;
    const text = buildCommunityBulletin(snapshot, profile, plan);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2500);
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
        scheduleShareReset();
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
      scheduleShareReset();
    } catch {
      setShareFeedback('Sharing unavailable in this browser');
      scheduleShareReset();
    }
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
              onClick={() => void handleCopyBulletin()}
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

      {!isLoading && plan && <ActionPlanCards plan={plan} />}
    </section>
  );
};
