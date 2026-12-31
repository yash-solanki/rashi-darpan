import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { AuthMenu } from "../features/auth/AuthMenu";
import { SystemToggleWithTooltip } from "../features/chart/SystemToggleWithTooltip";
import type { SystemSource } from "../hooks/useUserPreferences";
import type { AstrologySystem, LocaleCode } from "../types/astro";
import { buildNavItems } from "./navItems";

interface NavbarProps {
  system: AstrologySystem;
  source: SystemSource;
  locale: LocaleCode;
  onSystemChange: (next: AstrologySystem) => void;
  onLocaleChange: (next: LocaleCode) => void;
}

// Header renders the shared menu config on desktop and in a hamburger
// panel on mobile, so new features appear in both from one place.
export function Navbar({
  system,
  source,
  locale,
  onSystemChange,
  onLocaleChange,
}: NavbarProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navItems = buildNavItems(system);

  const sourceLabel =
    source === "manual"
      ? t("system.sourceManual")
      : source === "geo"
        ? t("system.sourceGeo")
        : t("system.sourceTz");

  const controls = (
    <>
      <AuthMenu />
      <SystemToggleWithTooltip system={system} onChange={onSystemChange} />
      <div
        role="group"
        aria-label={t("language.label")}
        className="inline-flex rounded-lg border border-cosmic-600 bg-cosmic-900 p-1"
      >
        {(["en", "hi"] as LocaleCode[]).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => onLocaleChange(code)}
            aria-pressed={locale === code}
            className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-medium ${
              locale === code
                ? "bg-gold-gradient text-cosmic-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            {t(`language.${code}`)}
          </button>
        ))}
      </div>
    </>
  );

  const navLinks = (mobile: boolean) => (
    <nav
      aria-label={t("app.menuLabel")}
      className={mobile ? "flex flex-col gap-1" : "flex items-center gap-1"}
    >
      {navItems.map((item) => (
        <NavLink
          key={item.key}
          to={item.to}
          end={item.end}
          onClick={() => setMenuOpen(false)}
          className={({ isActive }) =>
            `rounded-md px-3 py-2 text-sm font-medium ${
              isActive && !item.to.includes("#")
                ? "bg-cosmic-800 text-white"
                : "text-slate-300 hover:text-white"
            }`
          }
        >
          {t(item.labelKey)}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-gold-500/20 bg-cosmic-950">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold-400/60 bg-cosmic-800 text-base text-gold-300">
            ☉
          </span>
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-bold tracking-wide text-gold-200">
              {t("app.title")}
            </span>
            <span className="hidden truncate text-[11px] text-slate-400 sm:block">
              {t("app.subtitle")} · {sourceLabel}
            </span>
          </span>
        </Link>

        <div className="hidden items-center gap-3 lg:flex">
          {navLinks(false)}
          {controls}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={t("app.menuLabel")}
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-cosmic-600 bg-cosmic-900 text-lg text-gold-200 lg:hidden"
        >
          {menuOpen ? "×" : "☰"}
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-gold-500/20 px-4 py-3 lg:hidden">
          {navLinks(true)}
          <div className="mt-3 flex flex-wrap items-center gap-2.5 border-t border-cosmic-700 pt-3">
            {controls}
          </div>
        </div>
      )}
    </header>
  );
}
