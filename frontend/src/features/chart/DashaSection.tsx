import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { VimshottariDasha } from "../../types/astro";

// Chevron drawn as SVG so it sits optically centred in its circle,
// unlike a text glyph whose baseline pushes it off-centre.
function Chevron({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold-500/40"
    >
      <svg
        viewBox="0 0 24 24"
        className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}

function CurrentBadge({ label }: { label: string }) {
  return (
    <span className="shrink-0 rounded-full bg-gold-gradient px-1.5 py-0.5 text-[10px] font-bold text-cosmic-950">
      {label}
    </span>
  );
}

// Vimshottari timeline: Mahadasha rows open antardashas, and each
// antardasha row opens its pratyantardashas, running periods highlighted.
export function DashaSection({ dasha }: { dasha: VimshottariDasha }) {
  const { t } = useTranslation();
  const today = new Date().toISOString().slice(0, 10);
  const lord = (key: string) => t(`dasha.lords.${key}`, { defaultValue: key });
  const currentPeriod = dasha.periods.find(
    (period) => period.start <= today && today < period.end
  );
  const currentAntar = currentPeriod?.antardashas.find(
    (sub) => sub.start <= today && today < sub.end
  );
  // Running Mahadasha and antardasha start open so the current
  // pratyantardasha is visible without any tapping.
  const [openKeys, setOpenKeys] = useState<Set<string>>(
    () =>
      new Set(
        [
          currentPeriod && currentPeriod.lord + currentPeriod.start,
          currentPeriod &&
            currentAntar &&
            currentPeriod.lord + currentAntar.lord + currentAntar.start,
        ].filter(Boolean) as string[]
      )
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
                className="flex min-h-14 w-full items-center justify-between gap-2 px-4 py-3 text-left active:bg-gold-500/10 sm:px-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-slate-100 sm:text-base">
                    <span className="truncate">
                      {lord(period.lord)} {t("dasha.mahadasha")}
                    </span>
                    {current && <CurrentBadge label={t("dasha.current")} />}
                  </span>
                  <span className="mt-0.5 block whitespace-nowrap text-xs tabular-nums text-slate-400 sm:text-sm">
                    {period.start} → {period.end}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 self-center text-gold-200">
                  <span className="whitespace-nowrap text-[11px] font-medium leading-none sm:text-sm">
                    {open ? t("dasha.hideAntardashas") : t("dasha.showAntardashas")}
                  </span>
                  <Chevron open={open} />
                </span>
              </button>

              {open && (
                <ul className="space-y-1 border-t border-gold-500/15 px-3 py-3 sm:px-4">
                  {period.antardashas.map((sub) => {
                    const subKey = period.lord + sub.lord + sub.start;
                    const subCurrent = sub.start <= today && today < sub.end;
                    const subOpen = openKeys.has(subKey);
                    const pratyantardashas = sub.pratyantardashas ?? [];
                    return (
                      <li
                        key={subKey}
                        className={`overflow-hidden rounded-lg ${
                          subCurrent ? "bg-gold-500/15" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggle(subKey)}
                          aria-expanded={subOpen}
                          className="flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left active:bg-gold-500/10"
                        >
                          <span className="min-w-0 flex-1">
                            <span
                              className={`flex items-center gap-1.5 whitespace-nowrap text-sm ${
                                subCurrent
                                  ? "font-bold text-gold-200"
                                  : "text-slate-200"
                              }`}
                            >
                              <span className="truncate">
                                {lord(sub.lord)} {t("dasha.antardasha")}
                              </span>
                              {subCurrent && (
                                <CurrentBadge label={t("dasha.current")} />
                              )}
                            </span>
                            <span className="mt-0.5 block whitespace-nowrap text-xs tabular-nums text-slate-400">
                              {sub.start} → {sub.end}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 self-center text-gold-200">
                            <span className="hidden whitespace-nowrap text-[11px] font-medium leading-none min-[430px]:inline sm:text-xs">
                              {subOpen
                                ? t("dasha.hidePratyantardashas")
                                : t("dasha.showPratyantardashas")}
                            </span>
                            <Chevron open={subOpen} />
                          </span>
                        </button>

                        {subOpen && (
                          <ul className="space-y-0.5 border-t border-gold-500/10 px-3 py-2">
                            {pratyantardashas.map((praty) => {
                              const pratyCurrent =
                                praty.start <= today && today < praty.end;
                              return (
                                <li
                                  key={praty.lord + praty.start}
                                  className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-md px-2 py-1.5 text-[13px] ${
                                    pratyCurrent
                                      ? "bg-gold-500/20 font-bold text-gold-100"
                                      : "text-slate-300"
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 whitespace-nowrap">
                                    {lord(praty.lord)}{" "}
                                    {t("dasha.pratyantardasha")}
                                    {pratyCurrent && (
                                      <CurrentBadge label={t("dasha.current")} />
                                    )}
                                  </span>
                                  <span className="whitespace-nowrap text-xs tabular-nums text-slate-400">
                                    {praty.start} → {praty.end}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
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
