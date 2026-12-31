import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { SOCIAL_LINKS } from "./socialLinks";

// Site footer with About and social links, kept identical on every route.
// Social URLs come from the shared config so they stay in one place.
export function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-gold-500/20 bg-cosmic-950">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-3 px-4 py-6 text-center">
        <p className="font-display text-lg font-bold text-gold-200">{t("app.title")}</p>
        <p className="text-sm text-slate-400">{t("app.footerTagline")}</p>
        <nav className="flex flex-wrap items-center justify-center gap-2">
          <Link
            to="/about"
            className="min-h-11 rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("app.navAbout")}
          </Link>
          <Link
            to="/privacy"
            className="min-h-11 rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("app.navPrivacy")}
          </Link>
          <Link
            to="/terms"
            className="min-h-11 rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("app.navTerms")}
          </Link>
          {SOCIAL_LINKS.map((link) => (
            <a
              key={link.key}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="min-h-11 rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
            >
              {t(link.labelKey)}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
