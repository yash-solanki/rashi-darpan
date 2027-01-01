import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  ApiClientError,
  askAiAstrologer,
  buildCompactChartSummary,
} from "../../api/client";
import type {
  AskAiResponse,
  AstrologySystem,
  CalculateChartResponse,
  LocaleCode,
} from "../../types/astro";

interface AiAstrologerCardProps {
  chart: CalculateChartResponse;
  system: AstrologySystem;
  locale: LocaleCode;
}

const CHIP_KEYS = ["career", "marriage", "money", "health"] as const;

// Displays the grounded AI Q&A panel directly below calculated chart results,
// sending only compact chart placements and dasha dates to protect user privacy.
export function AiAstrologerCard({ chart, system, locale }: AiAstrologerCardProps) {
  const { t } = useTranslation();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AskAiResponse | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const chartScopeKey = `${chart.name}|${chart.birthUtc}|${system}|${locale}`;

  // Clear previous answer/error when switching profiles, recalculating, or toggling system/locale.
  useEffect(() => {
    abortRef.current?.abort();
    setResult(null);
    setError(null);
  }, [chartScopeKey]);

  async function submitQuestion(textToAsk: string) {
    const trimmed = textToAsk.trim();
    if (!trimmed) {
      setError(t("ai.emptyError"));
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const response = await askAiAstrologer(
        {
          chartSummary: buildCompactChartSummary(chart, system),
          question: trimmed,
          locale,
        },
        controller.signal
      );
      setResult(response);
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        return;
      }
      if (err instanceof ApiClientError && err.status === 429) {
        setError(err.message || t("ai.rateLimitError"));
      } else if (err instanceof ApiClientError && err.message) {
        setError(err.message);
      } else {
        setError(t("ai.genericError"));
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }

  function handleChipClick(chipKey: (typeof CHIP_KEYS)[number]) {
    if (loading) return;
    const prompt = t(`ai.chips.${chipKey}.prompt`);
    setQuestion(prompt);
    void submitQuestion(prompt);
  }

  return (
    <section className="mt-6 rounded-3xl border border-gold-500/20 bg-cosmic-900 p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white sm:text-lg">{t("ai.title")}</h2>
        <span className="rounded-full border border-gold-500/35 bg-gold-500/10 px-3 py-0.5 text-xs font-medium text-gold-300">
          {t("ai.badge")}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
        {t("ai.description")}
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t("ai.chipsLabel")}>
        {CHIP_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={loading}
            onClick={() => handleChipClick(key)}
            className="min-h-10 rounded-full border border-gold-500/30 bg-cosmic-950 px-3.5 py-1.5 text-xs font-medium text-gold-200 transition hover:border-gold-400 hover:bg-cosmic-800 disabled:opacity-50 sm:text-sm"
          >
            {t(`ai.chips.${key}.label`)}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-stretch"
      >
        <textarea
          rows={2}
          maxLength={400}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t("ai.inputPlaceholder")}
          aria-label={t("ai.title")}
          className="min-w-0 flex-1 resize-none rounded-xl border border-gold-500/25 bg-cosmic-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-gold-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="min-h-11 shrink-0 rounded-xl bg-gold-gradient px-5 py-2.5 text-sm font-bold text-cosmic-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? t("ai.askingButton") : t("ai.askButton")}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-xs leading-relaxed text-amber-200 sm:text-sm"
        >
          {error}
        </p>
      )}

      {loading && (
        <div
          aria-busy="true"
          className="mt-4 animate-pulse space-y-2 rounded-2xl border border-gold-500/20 bg-cosmic-950 p-4"
        >
          <div className="h-3 w-1/3 rounded bg-cosmic-800" />
          <div className="h-3 w-full rounded bg-cosmic-800" />
          <div className="h-3 w-5/6 rounded bg-cosmic-800" />
        </div>
      )}

      {result && !loading && (
        <article className="mt-4 rounded-2xl border border-gold-500/30 bg-cosmic-950 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-500/15 pb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gold-300">
              {t("ai.answerHeading")}
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              {result.cached && (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-300">
                  {t("ai.cachedBadge")}
                </span>
              )}
              <span>{t("ai.remainingBadge", { count: result.remainingToday })}</span>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-200 whitespace-pre-line">
            {result.answer}
          </div>

          <p className="mt-4 border-t border-gold-500/15 pt-3 text-xs leading-relaxed text-slate-400">
            {result.disclaimer}
          </p>
        </article>
      )}
    </section>
  );
}
