import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { fetchSignGuide } from "../api/client";
import { AdSlot } from "../components/AdSlot";
import { usePageMeta } from "../hooks/usePageMeta";
import type { AstrologySystem, LocaleCode, SignGuideResponse } from "../types/astro";

const SIGN_KEYS = [
  "aries",
  "taurus",
  "gemini",
  "cancer",
  "leo",
  "virgo",
  "libra",
  "scorpio",
  "sagittarius",
  "capricorn",
  "aquarius",
  "pisces",
] as const;

interface GuidePageProps {
  locale: LocaleCode;
}

export function GuidePage({ locale }: GuidePageProps) {
  const { t } = useTranslation();
  const params = useParams<{ system: string; signKey: string }>();

  const system: AstrologySystem = params.system === "western" ? "western" : "vedic";
  const signKey = SIGN_KEYS.includes(
    (params.signKey ?? "aries") as (typeof SIGN_KEYS)[number]
  )
    ? (params.signKey ?? "aries")
    : "aries";

  const [guide, setGuide] = useState<SignGuideResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const res = await fetchSignGuide(system, signKey, locale, controller.signal);
        setGuide(res);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError(t("guides.error"));
        }
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [system, signKey, locale, t]);

  usePageMeta({
    title: guide
      ? t("seo.guideTitle", { title: guide.title })
      : t("guides.heading"),
    description: guide
      ? t("seo.guideDescription", { summary: guide.summary })
      : t("guides.subheading"),
  });

  const alternateSystem: AstrologySystem =
    system === "vedic" ? "western" : "vedic";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">{t("guides.heading")}</h1>
          <p className="text-xs text-slate-400">{t("guides.subheading")}</p>
        </div>

        <Link
          to="/"
          className="rounded-lg border border-cosmic-600 bg-cosmic-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-gold-400 hover:text-white"
        >
          {t("guides.backToCalculator")}
        </Link>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-gold-500/20 bg-cosmic-900 p-6 text-sm text-slate-300">
          {t("guides.loading")}
        </div>
      ) : error || !guide ? (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-6 text-sm text-rose-200">
          {error ?? t("guides.error")}
        </div>
      ) : (
        <article className="space-y-5 rounded-2xl border border-gold-500/20 bg-cosmic-900 p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gold-500/20 pb-4">
            <div>
              <h2 className="text-lg font-bold text-gold-300">{guide.title}</h2>
              <p className="mt-1 text-xs text-slate-400">
                {t("guides.element")}: <span className="text-slate-200">{guide.element}</span> ·{" "}
                {t("guides.rulingPlanet")}:{" "}
                <span className="text-slate-200">{guide.rulingPlanet}</span>
              </p>
            </div>
            <Link
              to={`/guides/${alternateSystem}/${guide.signKey}`}
              className="rounded-lg border border-cosmic-600/40 bg-cosmic-600/10 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-cosmic-600/20"
            >
              {alternateSystem === "vedic"
                ? t("guides.switchToVedic")
                : t("guides.switchToWestern")}
            </Link>
          </div>

          <p className="text-sm leading-relaxed text-slate-200">{guide.summary}</p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-gold-500/20 bg-cosmic-950 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                {t("chart.strengthsLabel")}
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                {guide.strengths.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-gold-500/20 bg-cosmic-950 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gold-300">
                {t("chart.watchOutsLabel")}
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {guide.watchOuts.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>
        </article>
      )}

      <section className="rounded-2xl border border-gold-500/20 bg-cosmic-900 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          {t("guides.allSignsHeading")}
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {SIGN_KEYS.map((key) => (
            <Link
              key={key}
              to={`/guides/${system}/${key}`}
              className={`rounded-lg border px-3 py-2 text-center text-xs font-medium transition ${
                key === signKey
                  ? "border-gold-400 bg-gold-500/15 text-gold-200"
                  : "border-gold-500/20 bg-cosmic-950 text-slate-300 hover:border-slate-600 hover:text-white"
              }`}
            >
              {t(`signs.${key}`)}
            </Link>
          ))}
        </div>
      </section>

      <AdSlot placement="guide" />
    </div>
  );
}

export default GuidePage;
