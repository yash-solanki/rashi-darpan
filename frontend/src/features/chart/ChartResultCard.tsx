import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type {
  AstrologySystem,
  CalculateChartResponse,
  InsightItem,
  LocaleCode,
  PlanetPlacement,
  TransitItem,
} from "../../types/astro";
import { DashaSection } from "./DashaSection";
import { NorthIndianKundliSvg } from "./NorthIndianKundliSvg";
import { ResultTabs } from "./ResultTabs";
import { WesternWheelSvg } from "./WesternWheelSvg";

interface ChartResultCardProps {
  system: AstrologySystem;
  locale: LocaleCode;
  chart: CalculateChartResponse | null;
  resolvedPlace?: string;
  stale?: boolean;
}

type ResultTabId = "overview" | "chart" | "planets" | "dasha" | "gochar";

// Results are split into tabs so users tap to a section instead of
// scrolling one long page; Overview stays the default landing section.
export function ChartResultCard({ system, locale, chart, resolvedPlace, stale }: ChartResultCardProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ResultTabId>("overview");
  const chartKey = chart ? `${chart.name}|${chart.birthUtc}` : "";

  // A new kundli starts on Overview; a language refetch keeps the tab,
  // because name and birth time stay the same across that refresh.
  useEffect(() => {
    setActiveTab("overview");
  }, [chartKey]);

  if (!chart) {
    return (
      <section className="rounded-3xl border border-gold-500/20 bg-cosmic-900 p-5 shadow-sm sm:p-8">
        <h2 className="text-lg font-semibold text-white">{t("chart.emptyTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          {t("chart.emptyBody")}
        </p>
      </section>
    );
  }

  const isVedic = system === "vedic";
  // Western has no dasha, so its tab is hidden and never stays active.
  const tab: ResultTabId = !isVedic && activeTab === "dasha" ? "overview" : activeTab;
  const tabs = [
    { id: "overview", label: t("chart.tabs.overview") },
    { id: "chart", label: t("chart.tabs.chart") },
    { id: "planets", label: t("chart.tabs.planets") },
    ...(isVedic ? [{ id: "dasha", label: t("chart.tabs.dasha") }] : []),
    { id: "gochar", label: t("chart.tabs.gochar") },
  ];

  return (
    <section className="rounded-3xl border border-gold-500/20 bg-cosmic-900 p-5 shadow-sm sm:p-8">
      {stale && (
        <p role="status" className="mb-4 rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-2 text-xs text-amber-200">
          {t("chart.staleNotice")}
        </p>
      )}

      <ResultHeader chart={chart} isVedic={isVedic} resolvedPlace={resolvedPlace} />

      <ResultTabs
        tabs={tabs}
        activeId={tab}
        onChange={(id) => setActiveTab(id as ResultTabId)}
        label={t("chart.tabs.label")}
      />

      <div
        role="tabpanel"
        id={`result-panel-${tab}`}
        aria-labelledby={`result-tab-${tab}`}
        className="pt-6"
      >
        {tab === "overview" && (
          <OverviewPanel chart={chart} isVedic={isVedic} onOpenTab={setActiveTab} />
        )}
        {tab === "chart" &&
          (isVedic ? (
            <NorthIndianKundliSvg vedic={chart.vedic} locale={locale} />
          ) : (
            <WesternWheelSvg western={chart.western} locale={locale} />
          ))}
        {tab === "planets" && (
          <PlanetsPanel
            planets={isVedic ? chart.vedic.planets : chart.western.planets}
            isVedic={isVedic}
          />
        )}
        {tab === "dasha" && chart.vedic.dasha && (
          <DashaSection dasha={chart.vedic.dasha} />
        )}
        {tab === "gochar" && (
          <GocharPanel
            transits={isVedic ? chart.transits.vedicTransits : chart.transits.westernTransits}
            observedUtc={chart.transits.observedUtc}
          />
        )}
      </div>
    </section>
  );
}

// Name, place and system badges stay above the tabs on every section,
// so users always know whose kundli they are looking at.
function ResultHeader({
  chart,
  isVedic,
  resolvedPlace,
}: {
  chart: CalculateChartResponse;
  isVedic: boolean;
  resolvedPlace?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gold-500/20 pb-5">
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
          <span className="inline-flex max-w-full items-center break-all rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
            {t("chart.tzBadge", { timezone: chart.timezone, utc: chart.birthUtc })}
          </span>
        </div>
        <p className="mt-3 text-lg font-semibold text-white">{chart.name}</p>
        {resolvedPlace && (
          <p className="mt-1 text-sm text-gold-300/90">{resolvedPlace}</p>
        )}
      </div>
      <p className="hidden max-w-44 text-right text-xs leading-relaxed text-slate-400 sm:block">{t("chart.instantSwitchHint")}</p>
    </div>
  );
}

// Overview shows the four key facts in a 2x2 grid on mobile, the current
// dasha, and the first insights, with jump links into the other tabs.
function OverviewPanel({
  chart,
  isVedic,
  onOpenTab,
}: {
  chart: CalculateChartResponse;
  isVedic: boolean;
  onOpenTab: (tab: ResultTabId) => void;
}) {
  const { t } = useTranslation();
  const insights = isVedic ? chart.vedic.insights : chart.western.insights;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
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
            <SummaryTile label={t("chart.westernSummary.risingSign")} value={chart.western.risingSign} />
            <SummaryTile label={t("chart.westernSummary.houseSystem")} value={chart.western.houseSystem} />
          </>
        )}
      </div>

      {isVedic && chart.vedic.dasha && (
        <CurrentDashaChip chart={chart} onOpenTab={onOpenTab} />
      )}

      <InsightsList insights={insights} />

      <div className="flex flex-wrap gap-2">
        {(["chart", "planets", "gochar"] as ResultTabId[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onOpenTab(id)}
            className="min-h-12 rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 hover:bg-cosmic-800"
          >
            {t(`chart.tabs.${id}`)} →
          </button>
        ))}
      </div>
    </div>
  );
}

// One-line current mahadasha/antardasha with a jump into the Dasha tab,
// because that is the first thing most users look for after the rashi.
function CurrentDashaChip({
  chart,
  onOpenTab,
}: {
  chart: CalculateChartResponse;
  onOpenTab: (tab: ResultTabId) => void;
}) {
  const { t } = useTranslation();
  const today = new Date().toISOString().slice(0, 10);
  const maha = chart.vedic.dasha?.periods.find(
    (period) => period.start <= today && today < period.end
  );
  const antar = maha?.antardashas.find(
    (sub) => sub.start <= today && today < sub.end
  );
  if (!maha || !antar) return null;
  const lord = (key: string) => t(`dasha.lords.${key}`, { defaultValue: key });
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/40 bg-cosmic-950 px-5 py-4">
      <p className="text-base font-semibold text-gold-200">
        {t("chart.currentDasha", { maha: lord(maha.lord), antar: lord(antar.lord) })}
      </p>
      <button
        type="button"
        onClick={() => onOpenTab("dasha")}
        className="min-h-12 rounded-full bg-gold-gradient px-4 py-2 text-sm font-bold text-cosmic-950"
      >
        {t("chart.viewDasha")} →
      </button>
    </div>
  );
}

// Insights are capped at three so Overview stays short; the rest expand
// in place instead of pushing the page into another long scroll.
function InsightsList({ insights }: { insights: InsightItem[] }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? insights : insights.slice(0, 3);
  return (
    <div className="rounded-2xl border border-gold-500/20 bg-cosmic-950 px-5 py-2">
      <h3 className="py-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
        {t("chart.insightsTitle")}
      </h3>
      {visible.map((insight, idx) => (
        <article
          key={`${insight.ruleType}-${idx}`}
          className="border-t border-gold-500/10 py-4"
        >
          <h4 className="text-sm font-semibold text-gold-300">{insight.title}</h4>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{insight.summary}</p>
          {insight.strengths.length > 0 && (
            <p className="mt-2.5 text-xs leading-relaxed text-emerald-300/90">
              <span className="font-semibold">{t("chart.strengthsLabel")}: </span>
              {insight.strengths.join(" · ")}
            </p>
          )}
          {insight.watchOuts.length > 0 && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              <span className="font-semibold">{t("chart.watchOutsLabel")}: </span>
              {insight.watchOuts.join(" · ")}
            </p>
          )}
        </article>
      ))}
      {insights.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="min-h-12 text-sm font-medium text-gold-200"
        >
          {expanded ? t("chart.showFewerInsights") : t("chart.showAllInsights")}
        </button>
      )}
    </div>
  );
}

// Planetary positions keep their own tab; the table scrolls sideways
// inside the panel on narrow phones instead of widening the page.
function PlanetsPanel({
  planets,
  isVedic,
}: {
  planets: PlanetPlacement[];
  isVedic: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <h3 className="text-lg font-semibold text-white">{t("chart.tableTitle")}</h3>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-gold-500/20">
        <table className="min-w-[560px] divide-y divide-slate-800 text-left text-sm">
          <thead className="bg-cosmic-950 text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">{t("chart.columns.planet")}</th>
              <th className="px-4 py-3 font-medium">{t("chart.columns.sign")}</th>
              <th className="px-4 py-3 font-medium">{t("chart.columns.degree")}</th>
              <th className="px-4 py-3 font-medium">{t("chart.columns.house")}</th>
              <th className="px-4 py-3 font-medium">{t("chart.columns.retrograde")}</th>
              {isVedic && (
                <th className="px-4 py-3 font-medium">{t("chart.columns.nakshatra")}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 bg-cosmic-900 text-slate-200">
            {planets.map((planet) => (
              <tr key={planet.key}>
                <td className="px-4 py-3 font-medium text-white">{planet.name}</td>
                <td className="px-4 py-3">{planet.sign}</td>
                <td className="px-4 py-3 tabular-nums">{planet.degreeDisplay}</td>
                <td className="px-4 py-3 tabular-nums">{planet.house}</td>
                <td className="px-4 py-3">
                  {planet.retrograde ? (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-medium text-rose-300">
                      {t("chart.retrogradeYes")}
                    </span>
                  ) : (
                    <span className="text-slate-400">{t("chart.retrogradeNo")}</span>
                  )}
                </td>
                {isVedic && (
                  <td className="px-4 py-3 text-slate-300">
                    {planet.nakshatra ? `${planet.nakshatra} (${planet.pada ?? 1})` : "—"}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Today's transits (gochar) get their own tab, separate from dasha,
// matching how users search for the two topics independently.
function GocharPanel({
  transits,
  observedUtc,
}: {
  transits: TransitItem[];
  observedUtc: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl border border-gold-500/20 bg-cosmic-950 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          {t("chart.transitsTitle")}
        </h3>
        <span className="text-[11px] text-slate-500">
          {t("chart.transitsObserved", { utc: observedUtc })}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {transits.map((tr) => (
          <div
            key={tr.planetKey}
            className="rounded-xl border border-gold-500/15 bg-cosmic-900 p-4 text-sm"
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
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{tr.highlight}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-gold-500/20 bg-cosmic-950 p-4 sm:p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-2 break-words text-base font-semibold text-white">{value}</p>
    </div>
  );
}
