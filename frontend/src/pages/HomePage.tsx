import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { calculateDualChart } from "../api/client";
import { useAuth } from "../features/auth/authContext";
import { BirthDetailsForm } from "../features/chart/BirthDetailsForm";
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
  locale: LocaleCode;
}

export function HomePage({ system, locale }: HomePageProps) {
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
    setLastRequest(null);
    setStale(false);
    setFormKey((key) => key + 1);
  }

  return (
    <div className="space-y-6">
      {/* Brand hero echoes the channel banner so visitors recognise Rashi Darpan.
          Text stays in i18n so Hindi users get the same welcome. */}
      <section className="rounded-3xl border border-gold-500/25 bg-cosmic-900 px-4 py-6 sm:px-6 sm:py-8 text-center shadow-card">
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

        <div className="scroll-mt-24 lg:col-span-8" ref={resultsRef}>
          <ChartResultCard
            system={system}
            locale={locale}
            chart={chart}
            stale={stale}
            resolvedPlace={
              lastRequest
                ? t("chart.resolvedPlace", {
                    place: lastRequest.placeOfBirth,
                    latitude: lastRequest.latitude.toFixed(4),
                    longitude: lastRequest.longitude.toFixed(4),
                  })
                : undefined
            }
          />
        </div>
      </div>

      <AdSlot placement="home-results" />
    </div>
  );
}
