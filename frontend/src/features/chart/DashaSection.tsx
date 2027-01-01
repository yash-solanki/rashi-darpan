import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { VimshottariDasha } from "../../types/astro";

// Vimshottari timeline: each Mahadasha is a clear tap target that opens
// its antardashas below it, with the running periods highlighted.
export function DashaSection({ dasha }: { dasha: VimshottariDasha }) {
  const { t } = useTranslation();
  const today = new Date().toISOString().slice(0, 10);
  const lord = (key: string) => t(`dasha.lords.${key}`, { defaultValue: key });
  const currentKey = dasha.periods.find(
    (period) => period.start <= today && today < period.end
  );
  // The running Mahadasha starts open; users can open any other period,
  // and several can stay open at once for comparing dates side by side.
  const [openKeys, setOpenKeys] = useState<Set<string>>(
    () => new Set(currentKey ? [currentKey.lord + currentKey.start] : [])
  );

  function toggle(key: string) {
    setOpenKeys((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div>
      <h3 className="font-display text-xl font-bold text-gold-200">{t("dasha.title")}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">
        {t("dasha.balance", {
          lord: lord(dasha.startingLord),
          years: dasha.balanceYears,
        })}
      </p>
      <p className="mt-1 text-sm text-gold-200/90">{t("dasha.tapHint")}</p>

      <div className="mt-5 space-y-3">
        {dasha.periods.map((period) => {
          const key = period.lord + period.start;
          const current = period.start <= today && today < period.end;
          const open = openKeys.has(key);
          return (
            <div
              key={key}
              className={`overflow-hidden rounded-2xl border ${
                current
                  ? "border-gold-400/60 bg-cosmic-800"
                  : "border-gold-500/15 bg-cosmic-950/40"
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(key)}
                aria-expanded={open}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left active:bg-gold-500/10 sm:px-5"
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-100">
                    {lord(period.lord)} {t("dasha.mahadasha")}
                    {current && (
                      <span className="rounded-full bg-gold-gradient px-2 py-0.5 text-[11px] font-bold text-cosmic-950">
                        {t("dasha.current")}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-sm text-slate-400">
                    {period.start} → {period.end}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-sm font-medium text-gold-200">
                  <span className="text-xs sm:text-sm">
                    {open ? t("dasha.hideAntardashas") : t("dasha.showAntardashas")}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 items-center justify-center rounded-full border border-gold-500/40 text-xl leading-none transition-transform ${open ? "rotate-180" : ""}`}
                  >
                    ⌄
                  </span>
                </span>
              </button>

              {open && (
                <ul className="space-y-1 border-t border-gold-500/15 px-4 py-3 sm:px-5">
                  {period.antardashas.map((sub) => {
                    const subCurrent = sub.start <= today && today < sub.end;
                    return (
                      <li
                        key={sub.lord + sub.start}
                        className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg px-3 py-2.5 text-sm ${
                          subCurrent
                            ? "bg-gold-500/15 font-bold text-gold-200"
                            : "text-slate-300"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {lord(period.lord)} / {lord(sub.lord)} {t("dasha.antardasha")}
                          {subCurrent && (
                            <span className="rounded-full bg-gold-gradient px-2 py-0.5 text-[11px] font-bold text-cosmic-950">
                              {t("dasha.current")}
                            </span>
                          )}
                        </span>
                        <span className="tabular-nums text-slate-400">
                          {sub.start} → {sub.end}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
