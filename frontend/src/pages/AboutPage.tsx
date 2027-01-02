import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { SOCIAL_LINKS } from "../components/socialLinks";
import { usePageMeta } from "../hooks/usePageMeta";

// About page explains the brand and method in plain language for trust.
// Links visitors to Contact, Learning Guides, Privacy Policy, and Terms.
export function AboutPage() {
  const { t } = useTranslation();
  usePageMeta({ title: t("app.aboutMetaTitle"), description: t("app.aboutBody") });

  return (
    <section className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-gold-500/25 bg-cosmic-900 px-4 py-8 text-center shadow-card sm:px-8">
      <p className="text-gold-400" aria-hidden="true">☉ ✦ ☽</p>
      <h1 className="font-display text-3xl font-bold text-gold-200 sm:text-4xl">
        {t("app.aboutTitle")}
      </h1>
      <p className="text-base leading-relaxed text-slate-200">{t("app.aboutBody")}</p>
      <p className="text-sm leading-relaxed text-slate-400">{t("app.aboutMethod")}</p>
      <p className="text-sm leading-relaxed text-slate-300">{t("app.aboutMission")}</p>
      <div className="space-y-3">
        <p className="text-sm font-medium text-slate-300">{t("app.aboutFollow")}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {SOCIAL_LINKS.map((link) => (
            <a
              key={link.key}
              href={link.href}
              target="_blank"
              rel="noreferrer"
              className="min-h-11 rounded-full bg-gold-500 px-5 py-2 text-sm font-semibold text-cosmic-950 transition hover:bg-gold-400"
            >
              {t(link.labelKey)}
            </a>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-4 border-t border-gold-500/20 pt-5 text-sm">
        <Link to="/learn" className="text-gold-300 underline hover:text-gold-200">
          {t("app.navLearn")}
        </Link>
        <Link to="/contact" className="text-gold-300 underline hover:text-gold-200">
          {t("app.navContact")}
        </Link>
        <Link to="/privacy" className="text-gold-300 underline hover:text-gold-200">
          {t("app.navPrivacy")}
        </Link>
        <Link to="/terms" className="text-gold-300 underline hover:text-gold-200">
          {t("app.navTerms")}
        </Link>
      </div>
    </section>
  );
}

export default AboutPage;
