import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { AuthMenu } from "../features/auth/AuthMenu";
import type { AstrologySystem, LocaleCode } from "../types/astro";
import { buildNavItems } from "./navItems";

interface NavbarProps {
  system: AstrologySystem;
  locale: LocaleCode;
  onLocaleChange: (next: LocaleCode) => void;
}

// Clean single-row header keeping only navigation, profile dropdown, and language toggle;
// Moon/Sun switching lives directly beside chart results so nothing crowds or truncates.
export function Navbar({ system, locale, onLocaleChange }: NavbarProps) {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navItems = buildNavItems(system);

  const controls = (mobile: boolean) => (
    <div
      className={
        mobile
          ? "flex flex-wrap items-center gap-2.5"
          : "flex shrink-0 flex-nowrap items-center gap-2"
      }
    >
      <AuthMenu />
      <div
        role="group"
        aria-label={t("language.label")}
        className="inline-grid grid-cols-2 rounded-xl border border-cosmic-600 bg-cosmic-900 p-1"
      >
        {(["en", "hi"] as LocaleCode[]).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => onLocaleChange(code)}
            aria-pressed={locale === code}
            className={`flex min-h-12 min-w-[68px] items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-center text-sm font-medium transition ${
              locale === code
                ? "bg-gold-gradient font-bold text-cosmic-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            {t(`language.${code}`)}
          </button>
        ))}
      </div>
    </div>
  );

  const navLinks = (mobile: boolean) => (
    <nav
      aria-label={t("app.menuLabel")}
      className={mobile ? "flex flex-col gap-1.5" : "flex items-center gap-0.5"}
    >
      {navItems.map((item) => (
        <NavLink
          key={item.key}
          to={item.to}
          end={item.end}
          onClick={() => setMenuOpen(false)}
          className={({ isActive }) =>
            `flex min-h-12 items-center whitespace-nowrap rounded-xl py-2 text-sm font-medium transition ${
              mobile ? "px-3.5" : "px-2.5"
            } ${
              isActive && !item.to.includes("#")
                ? "bg-cosmic-800 text-white"
                : "text-slate-300 hover:bg-cosmic-900 hover:text-white"
            }`
          }
        >
          {t(item.labelKey)}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-gold-500/20 bg-cosmic-950/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold-400/60 bg-cosmic-800 text-base text-gold-300">
            ☉
          </span>
          <span className="whitespace-nowrap font-display text-lg font-bold tracking-wide text-gold-200 sm:text-xl">
            {t("app.title")}
          </span>
        </Link>

        <div className="hidden items-center gap-2 xl:flex">
          {navLinks(false)}
          {controls(false)}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={t("app.menuLabel")}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cosmic-600 bg-cosmic-900 text-lg text-gold-200 xl:hidden"
        >
          {menuOpen ? "×" : "☰"}
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-gold-500/20 px-4 py-3 xl:hidden">
          {navLinks(true)}
          <div className="mt-3 border-t border-cosmic-700 pt-3">{controls(true)}</div>
        </div>
      )}
    </header>
  );
}
