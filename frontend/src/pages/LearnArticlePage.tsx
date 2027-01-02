import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { AdSlot } from "../components/AdSlot";
import {
  ALL_ASTROLOGY_ARTICLES,
  findArticleBySlug,
} from "../features/learn/articlesData";
import { usePageMeta } from "../hooks/usePageMeta";
import type { LocaleCode } from "../types/astro";

interface LearnArticlePageProps {
  locale: LocaleCode;
}

// Long-form bilingual astrology guide page with dedicated SEO metadata, key takeaways,
// internal calculator CTA, and related-reading links matching the cosmic gold aesthetic.
export function LearnArticlePage({ locale }: LearnArticlePageProps) {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const article = findArticleBySlug(slug);

  const content = article ? article[locale] : null;
  usePageMeta({
    title: content
      ? t("seo.guideTitle", { title: content.title })
      : t("learn.notFoundTitle"),
    description: content ? content.metaDescription : t("learn.notFoundBody"),
  });

  if (!article || !content) {
    return (
      <section className="mx-auto max-w-3xl space-y-4 rounded-3xl border border-gold-500/25 bg-cosmic-900 p-6 text-center shadow-card">
        <h1 className="font-display text-2xl font-bold text-gold-200">
          {t("learn.notFoundTitle")}
        </h1>
        <p className="text-sm text-slate-300">{t("learn.notFoundBody")}</p>
        <Link
          to="/learn"
          className="inline-flex min-h-11 items-center rounded-full bg-gold-gradient px-5 py-2 text-sm font-bold text-cosmic-950"
        >
          {t("learn.allGuidesLink")}
        </Link>
      </section>
    );
  }

  const related = ALL_ASTROLOGY_ARTICLES.filter((a) => a.slug !== article.slug).slice(
    0,
    4
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-xs text-slate-400"
      >
        <Link to="/" className="hover:text-gold-200">
          {t("learn.breadcrumbHome")}
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/learn" className="hover:text-gold-200">
          {t("learn.breadcrumbGuides")}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-gold-200">{content.eyebrow}</span>
      </nav>

      <article className="space-y-6 rounded-3xl border border-gold-500/25 bg-cosmic-900 px-5 py-7 shadow-card sm:px-8 sm:py-9">
        <header className="space-y-3 border-b border-gold-500/20 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="rounded-full border border-gold-500/30 bg-cosmic-950 px-3 py-1 font-semibold uppercase tracking-wider text-gold-300">
              {content.eyebrow}
            </span>
            <span className="text-slate-400">
              {t("learn.readingTime", { minutes: article.readingMinutes })}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold leading-tight text-gold-200 sm:text-3xl">
            {content.title}
          </h1>
          <p className="text-base leading-relaxed text-slate-200">{content.intro}</p>
        </header>

        <div className="space-y-6">
          {content.sections.map((section) => (
            <section key={section.heading} className="space-y-3">
              <h2 className="font-display text-xl font-bold text-white">
                {section.heading}
              </h2>
              {section.paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  className="text-sm leading-relaxed text-slate-200 sm:text-base"
                >
                  {para}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-2 rounded-2xl border border-gold-500/20 bg-cosmic-950/70 p-4 text-sm leading-relaxed text-slate-200">
                  {section.bullets.map((item, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="text-gold-400" aria-hidden="true">
                        •
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <aside className="rounded-2xl border border-gold-500/30 bg-cosmic-950/80 p-5">
          <h2 className="font-display text-base font-bold text-gold-200">
            {t("learn.keyTakeawaysTitle")}
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-200">
            {content.keyTakeaways.map((point, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="text-emerald-300" aria-hidden="true">
                  ✓
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </aside>

        <div className="rounded-2xl border border-gold-400/30 bg-cosmic-950 p-5 text-center">
          <h2 className="font-display text-lg font-bold text-gold-200">
            {t("learn.ctaBoxTitle")}
          </h2>
          <p className="mx-auto mt-1 max-w-xl text-sm text-slate-300">
            {t("learn.ctaBoxBody")}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Link
              to="/"
              className="flex min-h-11 items-center rounded-full bg-gold-gradient px-5 py-2 text-sm font-bold text-cosmic-950 transition hover:brightness-105"
            >
              {t("learn.tryCalculator")}
            </Link>
            <Link
              to="/matching"
              className="flex min-h-11 items-center rounded-full border border-gold-500/35 px-5 py-2 text-sm font-medium text-gold-200 transition hover:bg-gold-500/10"
            >
              {t("learn.tryMatching")}
            </Link>
          </div>
        </div>
      </article>

      <section className="rounded-2xl border border-gold-500/20 bg-cosmic-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-gold-200">
            {t("learn.relatedTitle")}
          </h2>
          <Link
            to="/learn"
            className="text-xs font-semibold text-gold-300 underline hover:text-gold-200"
          >
            {t("learn.allGuidesLink")}
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {related.map((item) => {
            const rel = item[locale];
            return (
              <Link
                key={item.slug}
                to={`/learn/${item.slug}`}
                className="rounded-xl border border-gold-500/20 bg-cosmic-950/70 p-3.5 transition hover:border-gold-400/60"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-400">
                  {rel.eyebrow}
                </p>
                <p className="mt-1 text-sm font-semibold text-white">{rel.title}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <AdSlot placement="guide" />
    </div>
  );
}

export default LearnArticlePage;
