import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { AdSlot } from "../components/AdSlot";
import { ALL_ASTROLOGY_ARTICLES } from "../features/learn/articlesData";
import { usePageMeta } from "../hooks/usePageMeta";
import type { LocaleCode } from "../types/astro";

interface LearnIndexPageProps {
  locale: LocaleCode;
}

// Hub page listing all 10 long-form astrology guides plus direct links to the 12 sign guides.
export function LearnIndexPage({ locale }: LearnIndexPageProps) {
  const { t } = useTranslation();
  usePageMeta({
    title: t("learn.hubTitle"),
    description: t("learn.hubDescription"),
  });

  return (
    <div className="space-y-6">
      <header className="rounded-3xl border border-gold-500/25 bg-cosmic-900 px-5 py-7 text-center shadow-card sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-gold-400">
          {t("learn.breadcrumbGuides")}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-gold-200 sm:text-4xl">
          {t("learn.hubHeading")}
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
          {t("learn.hubSubheading")}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="flex min-h-11 items-center rounded-full bg-gold-gradient px-5 py-2 text-sm font-bold text-cosmic-950 transition hover:brightness-105"
          >
            {t("learn.tryCalculator")}
          </Link>
          <Link
            to="/guides/vedic/aries"
            className="flex min-h-11 items-center rounded-full border border-gold-500/30 px-5 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
          >
            {t("learn.signGuidesLink")}
          </Link>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {ALL_ASTROLOGY_ARTICLES.map((article) => {
          const content = article[locale];
          return (
            <Link
              key={article.slug}
              to={`/learn/${article.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-gold-500/20 bg-cosmic-900 p-5 shadow-sm transition hover:border-gold-400/60"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-gold-300">
                  <span className="font-semibold uppercase tracking-wider">
                    {content.eyebrow}
                  </span>
                  <span className="text-slate-400">
                    {t("learn.readingTime", { minutes: article.readingMinutes })}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-lg font-bold leading-snug text-white group-hover:text-gold-200">
                  {content.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  {content.shortSummary}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center text-xs font-semibold text-gold-300 group-hover:text-gold-200">
                →
              </span>
            </Link>
          );
        })}
      </section>

      <AdSlot placement="guide" />
    </div>
  );
}

export default LearnIndexPage;
