import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  ApiClientError,
  askAiAstrologer,
  buildCompactChartSummary,
} from "../../api/client";
import type {
  AstrologySystem,
  CalculateChartResponse,
  LocaleCode,
} from "../../types/astro";

interface AiChatWidgetProps {
  chart: CalculateChartResponse | null;
  system: AstrologySystem;
  locale: LocaleCode;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  cached?: boolean;
  remainingToday?: number;
  disclaimer?: string;
}

const CHIP_KEYS = ["career", "marriage", "money", "health"] as const;

// Floating chat widget with an inviting nudge pill so visitors can open the chat
// from anywhere and ask grounded questions about their active chart without leaving results.
export function AiChatWidget({ chart, system, locale }: AiChatWidgetProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const chartScopeKey = chart
    ? `${chart.name}|${chart.birthUtc}|${system}|${locale}`
    : `empty|${system}|${locale}`;

  // Reset transcript when the user calculates a new chart, switches system, or changes language.
  useEffect(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setLoading(false);
    if (chart) {
      setNudgeDismissed(false);
    }
  }, [chartScopeKey, chart]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, error, open]);

  async function submitQuestion(textToAsk: string) {
    const trimmed = textToAsk.trim();
    if (!chart) {
      setError(t("ai.noChartError"));
      return;
    }
    if (!trimmed) {
      setError(t("ai.emptyError"));
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");
    setError(null);
    setLoading(true);

    try {
      const res = await askAiAstrologer(
        {
          chartSummary: buildCompactChartSummary(chart, system),
          question: trimmed,
          locale,
        },
        controller.signal
      );
      setRemainingToday(res.remainingToday);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.answer,
          cached: res.cached,
          remainingToday: res.remainingToday,
          disclaimer: res.disclaimer,
        },
      ]);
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
    void submitQuestion(t(`ai.chips.${chipKey}.prompt`));
  }

  const activeLagna = chart ? (system === "vedic" ? chart.vedic.lagna : chart.western.risingSign) : "";
  const activeMoon = chart ? (system === "vedic" ? chart.vedic.moonSign : chart.western.moonSign) : "";
  const welcomeText = chart
    ? t("ai.welcomeWithChart", {
        system: system === "vedic" ? t("ai.systemVedic") : t("ai.systemWestern"),
        lagna: activeLagna,
        moon: activeMoon,
      })
    : t("ai.welcomeNoChart");

  if (!open) {
    return (
      <div className="fixed bottom-4 right-4 z-40 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2.5 sm:bottom-6 sm:right-6">
        {!nudgeDismissed && (
          <div className="flex items-start gap-2 rounded-2xl border border-gold-400/45 bg-cosmic-900/95 px-3.5 py-2.5 shadow-card backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                setNudgeDismissed(true);
              }}
              className="text-left text-xs font-medium leading-snug text-gold-100 hover:text-white sm:text-sm"
            >
              {chart ? t("ai.nudgeReady") : t("ai.nudge")}
            </button>
            <button
              type="button"
              onClick={() => setNudgeDismissed(true)}
              aria-label={t("ai.dismissNudge")}
              className="shrink-0 rounded-full px-1 text-sm leading-none text-slate-400 hover:text-white"
            >
              ×
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setNudgeDismissed(true);
          }}
          className="flex min-h-12 items-center gap-2 rounded-full bg-gold-gradient px-4 py-2.5 text-sm font-bold text-cosmic-950 shadow-card transition hover:brightness-105"
        >
          <span aria-hidden="true">✦</span>
          <span>{t("ai.launcherLabel")}</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label={t("ai.title")}
      className="fixed inset-x-3 bottom-3 z-50 flex max-h-[82vh] flex-col overflow-hidden rounded-3xl border border-gold-400/40 bg-cosmic-900 shadow-card sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-h-[78vh] sm:w-[400px]"
    >
      <header className="flex items-start justify-between gap-2 border-b border-gold-500/20 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-white sm:text-base">{t("ai.title")}</h2>
            {remainingToday !== null && (
              <span className="rounded-full border border-gold-500/30 bg-gold-500/10 px-2 py-0.5 text-[11px] font-medium text-gold-200">
                {t("ai.remainingBadge", { count: remainingToday })}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{t("ai.privacyNote")}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("ai.closeChat")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold-500/25 bg-cosmic-950 text-lg leading-none text-slate-300 hover:border-gold-400 hover:text-white"
        >
          ×
        </button>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto bg-cosmic-950/70 px-3.5 py-3">
        <div className="mr-auto max-w-[92%] rounded-2xl rounded-bl-sm border border-gold-500/20 bg-cosmic-900 px-3.5 py-2.5 text-xs leading-relaxed text-slate-200 sm:text-sm">
          {welcomeText}
        </div>

        {messages.map((msg) =>
          msg.role === "user" ? (
            <div
              key={msg.id}
              className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm border border-gold-400/35 bg-gold-500/15 px-3.5 py-2 text-xs leading-relaxed text-gold-100 sm:text-sm"
            >
              {msg.text}
            </div>
          ) : (
            <article
              key={msg.id}
              className="mr-auto max-w-[94%] rounded-2xl rounded-bl-sm border border-gold-500/25 bg-cosmic-900 px-3.5 py-3 text-xs leading-relaxed text-slate-200 sm:text-sm"
            >
              <div className="whitespace-pre-line">{msg.text}</div>
              {(msg.cached || msg.disclaimer) && (
                <footer className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-gold-500/15 pt-2 text-[11px] text-slate-400">
                  {msg.cached && (
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                      {t("ai.cachedBadge")}
                    </span>
                  )}
                  {msg.disclaimer && <span>{msg.disclaimer}</span>}
                </footer>
              )}
            </article>
          )
        )}

        {loading && (
          <div
            aria-busy="true"
            className="mr-auto max-w-[75%] animate-pulse rounded-2xl rounded-bl-sm border border-gold-500/20 bg-cosmic-900 px-3.5 py-2.5 text-xs text-gold-200"
          >
            {t("ai.askingButton")}
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mr-auto max-w-[94%] rounded-2xl border border-amber-500/40 bg-amber-950/50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200"
          >
            {error}
          </p>
        )}

        <div ref={endRef} />
      </div>

      {chart && (
        <div
          className="flex flex-wrap gap-1.5 border-t border-gold-500/15 bg-cosmic-900 px-3.5 pt-2.5"
          role="group"
          aria-label={t("ai.chipsLabel")}
        >
          {CHIP_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              disabled={loading}
              onClick={() => handleChipClick(key)}
              className="min-h-8 rounded-full border border-gold-500/30 bg-cosmic-950 px-3 py-1 text-xs font-medium text-gold-200 transition hover:border-gold-400 hover:bg-cosmic-800 disabled:opacity-50"
            >
              {t(`ai.chips.${key}.label`)}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex items-center gap-2 bg-cosmic-900 p-3"
      >
        <input
          type="text"
          maxLength={400}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t("ai.inputPlaceholder")}
          aria-label={t("ai.title")}
          className="h-10 min-w-0 flex-1 rounded-xl border border-gold-500/25 bg-cosmic-950 px-3 text-sm text-white placeholder-slate-500 focus:border-gold-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-10 shrink-0 rounded-xl bg-gold-gradient px-3.5 text-xs font-bold text-cosmic-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {t("ai.askButton")}
        </button>
      </form>
    </section>
  );
}
