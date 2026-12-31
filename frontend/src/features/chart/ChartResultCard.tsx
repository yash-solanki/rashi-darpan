import { useTranslation } from "react-i18next";

import type {
  AstrologySystem,
  CalculateChartResponse,
  LocaleCode,
} from "../../types/astro";
import { DashaSection } from "./DashaSection";
import { NorthIndianKundliSvg } from "./NorthIndianKundliSvg";
import { WesternWheelSvg } from "./WesternWheelSvg";

interface ChartResultCardProps {
  system: AstrologySystem;
  locale: LocaleCode;
  chart: CalculateChartResponse | null;
  resolvedPlace?: string;
  stale?: boolean;
}

export function ChartResultCard({ system, locale, chart, resolvedPlace, stale }: ChartResultCardProps) {
  const { t } = useTranslation();

  if (!chart) {
    return (
      <section className="rounded-2xl border border-gold-500/20 bg-cosmic-900 p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-white">{t("chart.emptyTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          {t("chart.emptyBody")}
        </p>
      </section>
    );
  }

  const isVedic = system === "vedic";
  const activePlanets = isVedic ? chart.vedic.planets : chart.western.planets;
  const activeInsights = isVedic ? chart.vedic.insights : chart.western.insights;
  const activeTransits = isVedic
    ? chart.transits.vedicTransits
    : chart.transits.westernTransits;

  return (
    <section className="space-y-6 rounded-2xl border border-gold-500/20 bg-cosmic-900 p-4 shadow-sm sm:p-6">
      {stale && (
        <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-2 text-xs text-amber-200">
          {t("chart.staleNotice")}
        </p>
      )}

      {/* Header & Timezone Verification Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gold-500/20 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                isVedic
                  ? "bg-gold-500/15 text-gold-300"
                  : "bg-cosmic-600/15 text-indigo-300"
              }`}
            >
              {isVedic ? t("chart.activeVedic") : t("chart.activeWestern")}
            </span>
            <span className="inline-flex items-center max-w-full break-all rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
              {t("chart.tzBadge", { timezone: chart.timezone, utc: chart.birthUtc })}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-300">{chart.name}</p>
          {resolvedPlace && (
            <p className="mt-0.5 text-xs text-gold-300/90">{resolvedPlace}</p>
          )}
        </div>
        <p className="text-xs text-slate-400">{t("chart.instantSwitchHint")}</p>
      </div>

      {/* Key Trio + Technical Metadata Tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {isVedic ? (
          <>
            <SummaryTile label={t("chart.vedicSummary.lagna")} value={chart.vedic.lagna} />
            <SummaryTile label={t("chart.vedicSummary.moonSign")} value={chart.vedic.moonSign} />
            <SummaryTile
              label={t("chart.vedicSummary.nakshatra")}
              value={t("chart.vedicSummary.padaValue", {
                nakshatra: chart.vedic.nakshatra,
                pada: chart.vedic.pada,
              })}
            />
            <SummaryTile
              label={t("chart.vedicSummary.ayanamsa")}
              value={`${chart.vedic.ayanamsaDegrees.toFixed(4)}°`}
            />
          </>
        ) : (
          <>
            <SummaryTile label={t("chart.westernSummary.sunSign")} value={chart.western.sunSign} />
            <SummaryTile label={t("chart.westernSummary.moonSign")} value={chart.western.moonSign} />
            <SummaryTile
              label={t("chart.westernSummary.risingSign")}
              value={chart.western.risingSign}
            />
            <SummaryTile
              label={t("chart.westernSummary.houseSystem")}
              value={chart.western.houseSystem}
            />
          </>
        )}
      </div>

      {/* SVG Chart Renderer + Deterministic Insights */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          {isVedic ? (
            <NorthIndianKundliSvg vedic={chart.vedic} locale={locale} />
          ) : (
            <WesternWheelSvg western={chart.western} locale={locale} />
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-gold-500/20 bg-cosmic-950 p-4 lg:col-span-7">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            {t("chart.insightsTitle")}
          </h3>
          <div className="space-y-3">
            {activeInsights.map((insight, idx) => (
              <article
                key={`${insight.ruleType}-${idx}`}
                className="rounded-lg border border-gold-500/20/90 bg-cosmic-900 p-3.5"
              >
                <h4 className="text-xs font-semibold text-gold-300">{insight.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">{insight.summary}</p>
                {insight.strengths.length > 0 && (
                  <p className="mt-2 text-[11px] text-emerald-300/90">
                    <span className="font-semibold">{t("chart.strengthsLabel")}: </span>
                    {insight.strengths.join(" · ")}
                  </p>
                )}
                {insight.watchOuts.length > 0 && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    <span className="font-semibold">{t("chart.watchOutsLabel")}: </span>
                    {insight.watchOuts.join(" · ")}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>

      {/* Planetary Positions Table */}
      <div>
        <h3 className="text-sm font-semibold text-white">{t("chart.tableTitle")}</h3>
        <div className="mt-3 overflow-x-auto rounded-xl border border-gold-500/20">
          <table className="min-w-[560px] divide-y divide-slate-800 text-left text-xs">
            <thead className="bg-cosmic-950 text-slate-400">
              <tr>
                <th className="px-3 py-2.5 font-medium">{t("chart.columns.planet")}</th>
                <th className="px-3 py-2.5 font-medium">{t("chart.columns.sign")}</th>
                <th className="px-3 py-2.5 font-medium">{t("chart.columns.degree")}</th>
                <th className="px-3 py-2.5 font-medium">{t("chart.columns.house")}</th>
                <th className="px-3 py-2.5 font-medium">{t("chart.columns.retrograde")}</th>
                {isVedic && (
                  <th className="px-3 py-2.5 font-medium">{t("chart.columns.nakshatra")}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 bg-cosmic-900 text-slate-200">
              {activePlanets.map((planet) => (
                <tr key={planet.key}>
                  <td className="px-3 py-2 font-medium text-white">{planet.name}</td>
                  <td className="px-3 py-2">{planet.sign}</td>
                  <td className="px-3 py-2 tabular-nums">{planet.degreeDisplay}</td>
                  <td className="px-3 py-2 tabular-nums">{planet.house}</td>
                  <td className="px-3 py-2">
                    {planet.retrograde ? (
                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-medium text-rose-300">
                        {t("chart.retrogradeYes")}
                      </span>
                    ) : (
                      <span className="text-slate-400">{t("chart.retrogradeNo")}</span>
                    )}
                  </td>
                  {isVedic && (
                    <td className="px-3 py-2 text-slate-300">
                      {planet.nakshatra
                        ? `${planet.nakshatra} (${planet.pada ?? 1})`
                        : "—"}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Current Transits Panel */}
      <div className="rounded-xl border border-gold-500/20 bg-cosmic-950 p-4">
        {isVedic && chart.vedic.dasha && <DashaSection dasha={chart.vedic.dasha} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            {t("chart.transitsTitle")}
          </h3>
          <span className="text-[11px] text-slate-500">
            {t("chart.transitsObserved", { utc: chart.transits.observedUtc })}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {activeTransits.map((tr) => (
            <div
              key={tr.planetKey}
              className="rounded-lg border border-gold-500/20/80 bg-cosmic-900 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-white">
                  {tr.planetName} · {tr.sign} ({tr.degreeDisplay})
                </span>
                {tr.relativeHouse && (
                  <span className="rounded bg-gold-500/15 px-1.5 py-0.5 text-[10px] font-medium text-gold-300">
                    {t("chart.gocharaHouse", { house: tr.relativeHouse })}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                {tr.highlight}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-gold-500/20 bg-cosmic-950 p-3.5">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-white">{value}</p>
    </div>
  );
}
