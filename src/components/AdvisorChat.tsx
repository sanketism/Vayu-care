import { Send } from 'lucide-react';
import React, { useState } from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type {
  AdvisorChatMessage,
  AirQualitySnapshot,
  HouseholdProfile,
} from '../types/airQuality';

interface AdvisorChatProps {
  snapshot: AirQualitySnapshot | null;
  profile: HouseholdProfile;
}

const STARTER_PROMPTS = [
  'Is it safe for children to walk to school right now?',
  'How can we reduce indoor smog without an expensive purifier?',
  'Which mask is actually effective for winter PM2.5?',
  'When is the safest time to open windows today?',
];

export const AdvisorChat: React.FC<AdvisorChatProps> = ({
  snapshot,
  profile,
}) => {
  const isOnline = useOnlineStatus();
  const [messages, setMessages] = useState<AdvisorChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendQuestion = async (textToAsk: string) => {
    const trimmed = textToAsk.trim();
    if (!trimmed || !snapshot || isSending) return;
    if (!isOnline) {
      setError('You are currently offline. Live AI Q&A will resume once connectivity returns; your saved Action Plan and Impact Simulator remain available.');
      return;
    }

    const userMsg: AdvisorChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setQuestion('');
    setIsSending(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/chat', {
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
          question: trimmed,
          history: messages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        timestamp?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Unable to reach AI advisor.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.reply!,
          timestamp: data.timestamp || new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Advisor request failed.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  return (
    <section
      id="ai-advisor"
      aria-labelledby="ai-advisor-heading"
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="border-b border-slate-200 pb-5">
        <h2
          id="ai-advisor-heading"
          className="font-display text-2xl font-semibold text-slate-900"
        >
          Context-Aware Family Air Quality Advisor
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Ask practical questions about commutes, school sports, masks, or indoor air hacks—grounded in live {snapshot?.location.name ?? 'local'} readings.
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={!snapshot || isSending}
            onClick={() => void sendQuestion(prompt)}
            className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div
        aria-live="polite"
        className="mt-5 max-h-80 space-y-3 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-4"
      >
        {messages.length === 0 ? (
          <p className="text-xs text-slate-600">
            Select a starter prompt above or ask your own question below. Responses automatically account for your city’s current PM2.5, thermal inversion risk, and household profile.
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg p-3.5 text-sm ${
                msg.role === 'user'
                  ? 'ml-auto max-w-2xl border border-teal-200 bg-teal-50 text-slate-900'
                  : 'mr-auto max-w-3xl border border-slate-200 bg-white text-slate-800'
              }`}
            >
              <div className="mb-1 text-[11px] font-medium text-slate-500">
                {msg.role === 'user' ? 'You' : 'VayuCare Advisor'}
              </div>
              <div className="whitespace-pre-line leading-relaxed">{msg.content}</div>
            </div>
          ))
        )}

        {isSending && (
          <div className="mr-auto max-w-md rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-500">
            Analyzing live telemetry and preparing tailored guidance…
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs text-rose-700">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="advisor-input" className="sr-only">
          Ask VayuCare air quality advisor a question
        </label>
        <input
          id="advisor-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={600}
          placeholder={
            snapshot
              ? `Ask about ${snapshot.location.name} air quality or indoor protection…`
              : 'Loading city telemetry…'
          }
          className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-500 focus:border-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/20"
        />
        <button
          type="submit"
          disabled={!snapshot || isSending || question.trim().length < 2}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <Send aria-hidden="true" className="h-4 w-4" />
          Ask Advisor
        </button>
      </form>
    </section>
  );
};
