import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import type { AstrologySystem } from "../../types/astro";

interface SystemToggleWithTooltipProps {
  system: AstrologySystem;
  onChange: (next: AstrologySystem) => void;
}

export function SystemToggleWithTooltip({
  system,
  onChange,
}: SystemToggleWithTooltipProps) {
  const { t } = useTranslation();
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const tooltipId = useId();

  return (
    <div className="relative flex items-center gap-2">
      <div
        role="group"
        aria-label={t("system.label")}
        className="inline-flex rounded-lg border border-cosmic-600 bg-cosmic-900 p-1"
      >
        <button
          type="button"
          onClick={() => onChange("vedic")}
          aria-pressed={system === "vedic"}
          className={`rounded-md px-3 py-1 text-xs font-medium transition sm:text-xs ${
            system === "vedic"
              ? "bg-gold-gradient text-cosmic-950 shadow-gold"
              : "text-slate-300 hover:text-white"
          }`}
        >
          {t("system.vedicLabel")}
        </button>
        <button
          type="button"
          onClick={() => onChange("western")}
          aria-pressed={system === "western"}
          className={`rounded-md px-3 py-1 text-xs font-medium transition sm:text-xs ${
            system === "western"
              ? "bg-cosmic-600 text-white shadow-sm"
              : "text-slate-300 hover:text-white"
          }`}
        >
          {t("system.westernLabel")}
        </button>
      </div>

      <div
        className="relative"
        onMouseEnter={() => setTooltipOpen(true)}
        onMouseLeave={() => setTooltipOpen(false)}
      >
        <button
          type="button"
          aria-label={t("system.tooltipAria")}
          aria-expanded={tooltipOpen}
          aria-describedby={tooltipOpen ? tooltipId : undefined}
          onClick={() => setTooltipOpen((prev) => !prev)}
          onFocus={() => setTooltipOpen(true)}
          onBlur={() => setTooltipOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setTooltipOpen(false);
            }
          }}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-cosmic-600 bg-cosmic-900 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white focus:outline-none focus:ring-2 focus:ring-gold-400"
        >
          ?
        </button>

        {tooltipOpen && (
          <div
            id={tooltipId}
            role="tooltip"
            className="absolute right-0 top-9 z-30 w-72 rounded-xl border border-cosmic-600 bg-cosmic-900 p-3.5 text-left shadow-xl sm:w-80"
          >
            <p className="text-xs font-semibold text-gold-300">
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
