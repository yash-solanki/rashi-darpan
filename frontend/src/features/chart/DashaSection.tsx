import { useTranslation } from "react-i18next";

import type { VimshottariDasha } from "../../types/astro";

// Vimshottari dasha timeline from the backend; current period highlighted
// so users see where they are in the 120-year cycle at a glance.
export function DashaSection({ dasha }: { dasha: VimshottariDasha }) {
  const { t } = useTranslation();
  const today = new Date().toISOString().slice(0, 10);
  const lord = (key: string) => t(`dasha.lords.${key}`, { defaultValue: key });

  return (
    <div>
      <h3 className="font-display text-lg font-bold text-gold-200">{t("dasha.title")}</h3>
      <p className="mt-1 text-xs text-slate-400">
        {t("dasha.balance", {
          lord: lord(dasha.startingLord),
          years: dasha.balanceYears,
        })}
      </p>
      <div className="mt-3 space-y-2">
        {dasha.periods.map((period) => {
          const current = period.start <= today && today < period.end;
          return (
            <details
              key={period.lord + period.start}
              open={current}
              className={`rounded-xl border px-3 py-2 ${
                current
                  ? "border-gold-400/60 bg-cosmic-800"
                  : "border-gold-500/15 bg-cosmic-950/40"
              }`}
            >
              <summary className="cursor-pointer text-sm font-semibold text-slate-100">
                {lord(period.lord)} {t("dasha.mahadasha")}
                <span className="ml-2 font-normal text-slate-400">
                  {period.start} → {period.end}
                </span>
                {current && (
                  <span className="ml-2 rounded-full bg-gold-gradient px-2 py-0.5 text-[11px] font-bold text-cosmic-950">
                    {t("dasha.current")}
                  </span>
                )}
              </summary>
              <ul className="mt-2 grid gap-1 text-xs text-slate-300 sm:grid-cols-2">
                {period.antardashas.map((sub) => {
                  const subCurrent = sub.start <= today && today < sub.end;
                  return (
                    <li
                      key={sub.lord + sub.start}
                      className={subCurrent ? "font-bold text-gold-200" : undefined}
                    >
                      {lord(period.lord)} / {lord(sub.lord)}: {sub.start} → {sub.end}
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
      </div>
    </div>
  );
}
