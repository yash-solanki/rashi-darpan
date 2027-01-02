import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import {
  ApiClientError,
  askAiAstrologer,
  buildCompactChartSummary,
  fetchAiQuota,
} from "../../api/client";
import { useAuth } from "../auth/authContext";
import { resolveAiUserIdentity } from "./aiIdentity";
import type {
  AstrologySystem,
  CalculateChartResponse,
  ChatTurn,
  LocaleCode,
} from "../../types/astro";

interface AiChatWidgetProps {
  chart: CalculateChartResponse;
  system: AstrologySystem;
  locale: LocaleCode;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  cached?: boolean;
  disclaimer?: string;
}

const CHIP_KEYS = ["career", "marriage", "money", "health"] as const;
const MAX_HISTORY_TURNS = 6;

// Intercom-style light floating chat widget rendered after a kundli is calculated,
// opening full-screen on phones with scroll-lock and syncing quota by persistent user ID.
export function AiChatWidget({ chart, system, locale }: AiChatWidgetProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [quota, setQuota] = useState<{ remaining: number; limit: number } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const chartScopeKey = `${chart.name}|${chart.birthUtc}|${system}|${locale}`;

  useEffect(() => {
    let active = true;
    void resolveAiUserIdentity(user?.email).then((id) => {
      if (active) setUserId(id);
    });
    return () => {
      active = false;
    };
  }, [user?.email]);

  // Reset transcript when the user calculates a new chart, switches system, or changes language.
  useEffect(() => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setLoading(false);
    setNudgeDismissed(false);
  }, [chartScopeKey]);

  // Lock background page scroll on mobile viewports so only the internal message list scrolls.
  useEffect(() => {
    if (!open) return;
    const mql = window.matchMedia("(max-width: 639px)");
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyTop = document.body.style.top;
    const prevBodyWidth = document.body.style.width;
    let lockedScrollY: number | null = null;

    const unlock = () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.top = prevBodyTop;
      document.body.style.width = prevBodyWidth;
      if (lockedScrollY !== null) {
        window.scrollTo(0, lockedScrollY);
        lockedScrollY = null;
      }
    };

    const applyScrollLock = () => {
      if (mql.matches) {
        if (lockedScrollY === null) {
          lockedScrollY = window.scrollY;
          document.documentElement.style.overflow = "hidden";
          document.body.style.overflow = "hidden";
          document.body.style.position = "fixed";
          document.body.style.top = `-${lockedScrollY}px`;
          document.body.style.width = "100%";
        }
      } else {
        unlock();
      }
    };

    applyScrollLock();
    mql.addEventListener("change", applyScrollLock);
    return () => {
      mql.removeEventListener("change", applyScrollLock);
      unlock();
    };
  }, [open]);

  // Load authoritative remaining quota for the resolved user/device ID whenever chat opens.
  useEffect(() => {
    if (!open || !userId) return;
    const controller = new AbortController();
    void fetchAiQuota(userId, controller.signal)
      .then((res) => setQuota({ remaining: res.remainingToday, limit: res.limit }))
      .catch(() => {
        // Ignore silent background sync errors; POST /api/v1/ai/ask surfaces actionable errors.
      });
    return () => controller.abort();
  }, [open, userId]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, error, open]);

  async function submitQuestion(textToAsk: string) {
    const trimmed = textToAsk.trim();
    if (!trimmed) {
      setError(t("ai.emptyError"));
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // Pass recent prior turns so follow-up questions keep context without burning token quota.
    const history: ChatTurn[] = messages.slice(-MAX_HISTORY_TURNS).map((m) => ({
      role: m.role,
      content: m.text,
    }));

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: trimmed },
    ]);
    setQuestion("");
    setError(null);
    setLoading(true);

    try {
      const activeUserId = userId ?? (await resolveAiUserIdentity(user?.email));
      const res = await askAiAstrologer(
        {
          chartSummary: buildCompactChartSummary(chart, system),
          question: trimmed,
          history,
          locale,
        },
        activeUserId,
        controller.signal
      );
      setQuota({ remaining: res.remainingToday, limit: res.dailyLimit });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.answer,
          cached: res.cached,
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        return;
      }
      if (err instanceof ApiClientError && err.status === 429) {
        setQuota((prev) => ({ remaining: 0, limit: prev?.limit ?? 5 }));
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

  const activeLagna = system === "vedic" ? chart.vedic.lagna : chart.western.risingSign;
  const activeMoon = system === "vedic" ? chart.vedic.moonSign : chart.western.moonSign;
  const welcomeText = t("ai.welcomeWithChart", {
    system: system === "vedic" ? t("ai.systemVedic") : t("ai.systemWestern"),
    lagna: activeLagna,
    moon: activeMoon,
  });

  if (!open) {
    return createPortal(
      <div className="fixed bottom-4 right-4 z-40 !mt-0 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2.5 sm:bottom-6 sm:right-6">
        {!nudgeDismissed && (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-slate-900 shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                setNudgeDismissed(true);
              }}
              className="min-h-10 text-left text-sm font-medium leading-snug text-slate-900 hover:text-indigo-700"
            >
              {t("ai.nudgeReady")}
            </button>
            <button
              type="button"
              onClick={() => setNudgeDismissed(true)}
              aria-label={t("ai.dismissNudge")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-900"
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
          className="flex min-h-12 items-center gap-2 whitespace-nowrap rounded-full bg-gold-gradient px-5 py-3 text-sm font-bold text-cosmic-950 shadow-[0_14px_36px_rgba(0,0,0,0.5)] transition hover:brightness-105"
        >
          <span aria-hidden="true">✦</span>
          <span>{t("ai.launcherLabel")}</span>
        </button>
      </div>,
      document.body
    );
  }

  return createPortal(
    <section
      aria-label={t("ai.title")}
      className="fixed inset-0 z-50 !mt-0 flex h-[100dvh] w-full flex-col overflow-hidden overscroll-contain bg-[#FAF8F3] text-slate-900 shadow-[0_24px_64px_rgba(0,0,0,0.6)] sm:inset-auto sm:bottom-6 sm:right-6 sm:h-auto sm:max-h-[78vh] sm:w-[410px] sm:rounded-3xl sm:border sm:border-slate-200"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="whitespace-nowrap text-base font-semibold text-slate-900">
              {t("ai.title")}
            </h2>
            {quota && (
              <span
                data-testid="ai-quota-badge"
                className="whitespace-nowrap rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900"
              >
                {t("ai.remainingBadge", {
                  count: quota.remaining,
                  limit: quota.limit,
                })}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs leading-snug text-slate-500">{t("ai.privacyNote")}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("ai.closeChat")}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-lg leading-none text-slate-700 hover:bg-slate-100 hover:text-slate-900"
        >
          ×
        </button>
      </header>

      <div
        data-testid="ai-chat-scroll"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#F3EFE6] px-3.5 py-3.5"
      >
        <div className="mr-auto max-w-[92%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 shadow-sm">
          {welcomeText}
        </div>

        {messages.map((msg) =>
          msg.role === "user" ? (
            <div
              key={msg.id}
              className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-indigo-700 px-3.5 py-2.5 text-sm leading-relaxed text-white shadow-sm"
            >
              {msg.text}
            </div>
          ) : (
            <article
              key={msg.id}
              className="mr-auto max-w-[94%] rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-800 shadow-sm"
            >
              <div className="whitespace-pre-line">{msg.text}</div>
              {(msg.cached || msg.disclaimer) && (
                <footer className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-xs text-slate-500">
                  {msg.cached && (
                    <span className="whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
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
            className="mr-auto max-w-[75%] animate-pulse rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 shadow-sm"
          >
            {t("ai.askingButton")}
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mr-auto max-w-[94%] rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm leading-relaxed text-amber-900 shadow-sm"
          >
            {error}
          </p>
        )}

        <div ref={endRef} />
      </div>

      <div
        className="flex shrink-0 flex-wrap gap-2 border-t border-slate-200 bg-white px-3.5 pt-2.5"
        role="group"
        aria-label={t("ai.chipsLabel")}
      >
        {CHIP_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={loading}
            onClick={() => handleChipClick(key)}
            className="min-h-12 whitespace-nowrap rounded-full border border-slate-300 bg-slate-100 px-3.5 py-2 text-sm font-medium text-slate-800 transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-50"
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
        className="flex shrink-0 items-center gap-2 bg-white p-3"
      >
        <input
          type="text"
          maxLength={400}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t("ai.inputPlaceholder")}
          aria-label={t("ai.title")}
          className="min-h-12 min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="min-h-12 shrink-0 whitespace-nowrap rounded-xl bg-gold-gradient px-4 text-sm font-bold text-cosmic-950 shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {t("ai.askButton")}
        </button>
      </form>
    </section>,
    document.body
  );
}
