import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { LEARN_ARTICLE_SUMMARIES } from "../features/learn/articlesMeta";
import { SOCIAL_LINKS } from "./socialLinks";

// Site footer linking all 10 original astrology guides, legal/trust pages, and social channels
// so visitors and search crawlers can reach every key resource from any route.
export function Footer() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "hi" ? "hi" : "en";

  return (
    <footer className="border-t border-gold-500/20 bg-cosmic-950">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="font-display text-lg font-bold text-gold-200">{t("app.title")}</p>
          <p className="text-sm text-slate-400">{t("app.footerTagline")}</p>
        </div>

        <section aria-label={t("app.footerGuidesHeading")} className="space-y-3">
          <h2 className="text-center text-xs font-semibold uppercase tracking-widest text-gold-300">
            {t("app.footerGuidesHeading")}
          </h2>
          <div className="grid grid-cols-1 gap-2 text-center sm:grid-cols-2 lg:grid-cols-5">
            {LEARN_ARTICLE_SUMMARIES.map((guide) => (
              <Link
                key={guide.slug}
                to={`/learn/${guide.slug}`}
                className="flex min-h-11 items-center justify-center rounded-xl border border-gold-500/20 bg-cosmic-900/60 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-gold-400/50 hover:text-gold-200"
              >
                {guide[locale].title}
              </Link>
            ))}
          </div>
        </section>

        <nav
          aria-label={t("app.footerLegalHeading")}
          className="flex flex-wrap items-center justify-center gap-2 border-t border-gold-500/15 pt-5"
        >
          <Link
            to="/learn"
            className="min-h-11 inline-flex items-center rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("app.navLearn")}
          </Link>
          <Link
            to="/about"
            className="min-h-11 inline-flex items-center rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("app.navAbout")}
          </Link>
          <Link
            to="/contact"
            className="min-h-11 inline-flex items-center rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("app.navContact")}
          </Link>
          <Link
            to="/privacy"
            className="min-h-11 inline-flex items-center rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("app.navPrivacy")}
          </Link>
          <Link
            to="/terms"
            className="min-h-11 inline-flex items-center rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("app.navTerms")}
          </Link>
          {SOCIAL_LINKS.map((link) => (
            <a
              key={link.key}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="min-h-11 inline-flex items-center rounded-full border border-gold-500/30 px-4 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
            >
              {t(link.labelKey)}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
