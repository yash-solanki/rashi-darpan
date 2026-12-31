import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { AuthMenu } from "../features/auth/AuthMenu";
import { SystemToggleWithTooltip } from "../features/chart/SystemToggleWithTooltip";
import type { SystemSource } from "../hooks/useUserPreferences";
import type { AstrologySystem, LocaleCode } from "../types/astro";

interface NavbarProps {
  system: AstrologySystem;
  source: SystemSource;
  locale: LocaleCode;
  onSystemChange: (next: AstrologySystem) => void;
  onLocaleChange: (next: LocaleCode) => void;
}

export function Navbar({
  system,
  source,
  locale,
  onSystemChange,
  onLocaleChange,
}: NavbarProps) {
  const { t } = useTranslation();

  const sourceLabel =
    source === "manual"
      ? t("system.sourceManual")
      : source === "geo"
        ? t("system.sourceGeo")
        : t("system.sourceTz");

  return (
    <header className="sticky top-0 z-20 border-b border-gold-500/20/80 bg-cosmic-950">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-gold-400/60 bg-cosmic-800 text-base text-gold-300 shadow-gold">
              ☉
            </span>
            <div>
              <span className="block font-display text-lg font-bold tracking-wide text-gold-200">
                {t("app.title")}
              </span>
              <span className="block text-[11px] text-slate-400">
                {t("app.subtitle")} · {sourceLabel}
              </span>
            </div>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1.5">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? "bg-cosmic-800 text-white"
                    : "text-slate-400 hover:text-white"
                }`
              }
            >
              {t("app.navCalculator")}
            </NavLink>
            <NavLink
              to={`/guides/${system}/aries`}
              className={({ isActive }) =>
                `rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? "bg-cosmic-800 text-white"
                    : "text-slate-400 hover:text-white"
                }`
              }
            >
              {t("app.navGuides")}
            </NavLink>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <AuthMenu />
          <SystemToggleWithTooltip system={system} onChange={onSystemChange} />

          <div
            role="group"
            aria-label={t("language.label")}
            className="inline-flex rounded-lg border border-cosmic-600 bg-cosmic-900 p-1"
          >
            <button
              type="button"
              onClick={() => onLocaleChange("en")}
              aria-pressed={locale === "en"}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                locale === "en"
                  ? "bg-gold-gradient text-cosmic-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {t("language.en")}
            </button>
            <button
              type="button"
              onClick={() => onLocaleChange("hi")}
              aria-pressed={locale === "hi"}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                locale === "hi"
                  ? "bg-gold-gradient text-cosmic-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {t("language.hi")}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
