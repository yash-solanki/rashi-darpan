import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { calculateDualChart } from "../api/client";
import { AiComingSoonCard } from "../features/ai-advisor/AiComingSoonCard";
import { BirthDetailsForm } from "../features/chart/BirthDetailsForm";
import { ChartResultCard } from "../features/chart/ChartResultCard";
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
  const activeLocaleRef = useRef(locale);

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

  async function handleCalculate(payload: CalculateChartRequest) {
    setLoading(true);
    setError(null);
    setLastRequest(payload);
    try {
      const response = await calculateDualChart(payload);
      setChart(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("form.errorGeneric"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <BirthDetailsForm
            locale={locale}
            loading={loading}
            error={error}
            onSubmit={handleCalculate}
          />
        </div>

        <div className="lg:col-span-8">
          <ChartResultCard system={system} locale={locale} chart={chart} />
        </div>
      </div>

      <AiComingSoonCard chartId={chart?.id} locale={locale} />
    </div>
  );
}
