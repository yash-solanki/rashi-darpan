import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import type { AstrologySystem } from "../../types/astro";

interface SystemToggleWithTooltipProps {
  system: AstrologySystem;
  onChange: (next: AstrologySystem) => void;
}

// Placed beside chart results so visitors switch Moon-based (Vedic) and Sun-based (Western)
// views cleanly without crowding the top navigation bar.
export function SystemToggleWithTooltip({
  system,
  onChange,
}: SystemToggleWithTooltipProps) {
  const { t } = useTranslation();
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const tooltipId = useId();

  return (
    <div className="relative flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label={t("system.label")}
        className="inline-flex rounded-xl border border-cosmic-600 bg-cosmic-900 p-1"
      >
        <button
          type="button"
          onClick={() => onChange("vedic")}
          aria-pressed={system === "vedic"}
          className={`min-h-12 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            system === "vedic"
              ? "bg-gold-gradient font-bold text-cosmic-950 shadow-gold"
              : "text-slate-300 hover:text-white"
          }`}
        >
          {t("system.vedicLabel")}
        </button>
        <button
          type="button"
          onClick={() => onChange("western")}
          aria-pressed={system === "western"}
          className={`min-h-12 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition ${
            system === "western"
              ? "bg-cosmic-600 font-semibold text-white shadow-sm"
              : "text-slate-300 hover:text-white"
          }`}
        >
          {t("system.westernLabel")}
        </button>
      </div>

      <div className="relative">
        <button
          type="button"
          aria-label={t("system.tooltipAria")}
          aria-expanded={tooltipOpen}
          aria-describedby={tooltipOpen ? tooltipId : undefined}
          onClick={() => setTooltipOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setTooltipOpen(false);
            }
          }}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-cosmic-600 bg-cosmic-900 text-sm font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white focus:outline-none focus:ring-2 focus:ring-gold-400"
        >
          ?
        </button>

        {tooltipOpen && (
          <div
            id={tooltipId}
            role="tooltip"
            className="absolute right-0 top-14 z-30 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-cosmic-600 bg-cosmic-900 p-3.5 text-left shadow-xl sm:w-80"
          >
            <p className="text-sm font-semibold text-gold-300">
              {t("system.tooltipTitle")}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {t("system.tooltipBody")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
