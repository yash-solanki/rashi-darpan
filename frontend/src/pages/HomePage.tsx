import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { calculateDualChart } from "../api/client";
import { useAuth } from "../features/auth/authContext";
import { AiChatWidget } from "../features/ai-advisor/AiChatWidget";
import { BirthDetailsForm } from "../features/chart/BirthDetailsForm";
import { SystemToggleWithTooltip } from "../features/chart/SystemToggleWithTooltip";
import { LEARN_ARTICLE_SUMMARIES } from "../features/learn/articlesMeta";
import { ProfileBar } from "../features/profiles/ProfileBar";
import type { KundliDetails, KundliProfile } from "../features/profiles/profileStore";
import { ChartResultCard } from "../features/chart/ChartResultCard";
import { AdSlot } from "../components/AdSlot";
import { usePageMeta } from "../hooks/usePageMeta";
import type {
  AstrologySystem,
  CalculateChartRequest,
  CalculateChartResponse,
  LocaleCode,
} from "../types/astro";

interface HomePageProps {
  system: AstrologySystem;
  onSystemChange: (next: AstrologySystem) => void;
  locale: LocaleCode;
}

export function HomePage({ system, onSystemChange, locale }: HomePageProps) {
  const { t } = useTranslation();
  const [chart, setChart] = useState<CalculateChartResponse | null>(null);
  const [lastRequest, setLastRequest] = useState<CalculateChartRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [initialDetails, setInitialDetails] = useState<KundliDetails | null>(null);
  const [currentDetails, setCurrentDetails] = useState<KundliDetails | null>(null);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [formCollapsed, setFormCollapsed] = useState(false);
  const { user } = useAuth();
  const { hash } = useLocation();
  const activeLocaleRef = useRef(locale);
  const resultsRef = useRef<HTMLDivElement>(null);
  const scrollToResultsRef = useRef(false);

  usePageMeta({
    title: t("seo.homeTitle"),
    description: t("seo.homeDescription"),
  });

  // Re-fetch localized chart labels & insights automatically when the user toggles EN/HI.
  useEffect(() => {
    if (activeLocaleRef.current === locale) {
      return;
    }
    activeLocaleRef.current = locale;
    if (!lastRequest) {
      return;
    }

    const controller = new AbortController();
    void (async () => {
      try {
        const refreshed = await calculateDualChart(
          { ...lastRequest, locale },
          controller.signal
        );
        setChart(refreshed);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError(err instanceof Error ? err.message : t("form.errorGeneric"));
        }
      }
    })();

    return () => controller.abort();
  }, [locale, lastRequest, t]);

  // Bring fresh results into view, mainly on mobile stacked layout.
  // Locale refreshes skip this so toggling language never jumps the page.
  useEffect(() => {
    if (chart && scrollToResultsRef.current) {
      scrollToResultsRef.current = false;
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [chart]);

  const handleDetailsChange = useCallback((details: KundliDetails | null) => {
    setCurrentDetails(details);
  }, []);

  // Menu "My Kundlis" lands on the saved-profiles section.
  useEffect(() => {
    if (hash === "#my-kundlis") {
      setFormCollapsed(false);
      document.getElementById("my-kundlis")?.scrollIntoView({ behavior: "smooth" });
    }
  }, [hash]);

  // Logging out clears the active profile marker, not the visible chart.
  useEffect(() => {
    if (!user) setActiveProfileId(null);
  }, [user]);

  async function handleCalculate(payload: CalculateChartRequest) {
    setLoading(true);
    setError(null);
    setLastRequest(payload);
    try {
      const response = await calculateDualChart(payload);
      scrollToResultsRef.current = true;
      setStale(false);
      setFormCollapsed(true);
      setChart(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("form.errorGeneric"));
    } finally {
      setLoading(false);
    }
  }

  // Switching profile refills the form and recalculates that kundli.
  function handleLoadProfile(profile: KundliProfile) {
    setActiveProfileId(profile.id);
    setInitialDetails(profile.details);
    setFormKey((key) => key + 1);
    void handleCalculate({ ...profile.details, locale });
  }

  function handleNewProfile() {
    setActiveProfileId(null);
    setInitialDetails(null);
    setCurrentDetails(null);
    setChart(null);
    setFormCollapsed(false);
    setLastRequest(null);
    setStale(false);
    setFormKey((key) => key + 1);
  }

  return (
    <div className="space-y-6">
      {/* Brand hero echoes the channel banner so visitors recognise Rashi Darpan.
          Text stays in i18n so Hindi users get the same welcome. */}
      <section className={`rounded-3xl border border-gold-500/25 bg-cosmic-900 px-4 text-center shadow-card sm:px-6 ${chart ? "hidden py-6 sm:block sm:py-8" : "py-6 sm:py-8"}`}>
        <p className="text-gold-400" aria-hidden="true">☉ ✦ ☽</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-gold-200 sm:text-4xl">
          {t("app.heroTitle")}
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
          {t("app.heroSubtitle")}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          {/* On mobile the form collapses to one line after a result, so
              the kundli is not buried under a screen of inputs. */}
          {formCollapsed && chart && lastRequest && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold-500/20 bg-cosmic-900 px-4 py-3 lg:hidden">
              <p className="min-w-0 truncate text-sm font-medium text-slate-200">
                {t("form.detailsSummary", {
                  name: lastRequest.name,
                  date: lastRequest.dateOfBirth,
                  place: lastRequest.placeOfBirth,
                })}
              </p>
              <button
                type="button"
                onClick={() => setFormCollapsed(false)}
                className="min-h-11 shrink-0 rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200"
              >
                {t("form.editDetails")}
              </button>
            </div>
          )}
          <div className={formCollapsed && chart ? "hidden space-y-4 lg:block" : "space-y-4"}>
          <ProfileBar
            currentDetails={currentDetails}
            activeId={activeProfileId}
            onLoad={handleLoadProfile}
            onNew={handleNewProfile}
          />
          <BirthDetailsForm
            key={formKey}
            initialDetails={initialDetails}
            onDetailsChange={handleDetailsChange}
            locale={locale}
            loading={loading}
            error={error}
            onSubmit={handleCalculate}
            onInputsChange={() => chart && setStale(true)}
          />
          {loading && (
            <p className="mt-3 animate-pulse text-sm text-gold-300">{t("form.slowHint")}</p>
          )}
          </div>
        </div>

        <div className="scroll-mt-24 space-y-4 lg:col-span-8" ref={resultsRef}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SystemToggleWithTooltip system={system} onChange={onSystemChange} />
          </div>
          <ChartResultCard
            system={system}
            locale={locale}
            chart={chart}
            stale={stale}
            resolvedPlace={lastRequest?.placeOfBirth}
            birthDate={lastRequest?.dateOfBirth}
          />
        </div>
      </div>

      <section className="rounded-3xl border border-gold-500/20 bg-cosmic-900 px-4 py-6 shadow-card sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gold-500/20 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-gold-200 sm:text-2xl">
              {t("learn.homeSectionTitle")}
            </h2>
            <p className="mt-1 text-sm text-slate-300">{t("learn.homeSectionSubtitle")}</p>
          </div>
          <Link
            to="/learn"
            className="min-h-11 inline-flex items-center rounded-full border border-gold-500/35 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("learn.allGuidesLink")}
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {LEARN_ARTICLE_SUMMARIES.map((guide) => {
            const meta = guide[locale];
            return (
              <Link
                key={guide.slug}
                to={`/learn/${guide.slug}`}
                className="flex flex-col justify-between rounded-2xl border border-gold-500/20 bg-cosmic-950/70 p-4 transition hover:border-gold-400/60"
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-400">
                    {meta.eyebrow}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold leading-snug text-white">
                    {meta.title}
                  </h3>
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {meta.shortSummary}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <AdSlot placement="home-results" />
      {chart && <AiChatWidget chart={chart} system={system} locale={locale} />}
    </div>
  );
}
