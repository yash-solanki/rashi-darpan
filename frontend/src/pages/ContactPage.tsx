import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { SOCIAL_LINKS } from "../components/socialLinks";
import { usePageMeta } from "../hooks/usePageMeta";

// Dedicated Contact page gives visitors and AdSense reviewers clear direct support channels
// for bug reports, privacy requests, and content corrections in English and Hindi.
export function ContactPage() {
  const { t } = useTranslation();
  usePageMeta({
    title: t("contact.metaTitle"),
    description: t("contact.metaDescription"),
  });

  const topics = t("contact.topics", {
    returnObjects: true,
  }) as { title: string; body: string }[];

  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-gold-500/25 bg-cosmic-900 px-4 py-8 shadow-card sm:px-8">
      <header className="space-y-2 text-center">
        <p className="text-gold-400" aria-hidden="true">
          ✉
        </p>
        <h1 className="font-display text-3xl font-bold text-gold-200 sm:text-4xl">
          {t("contact.title")}
        </h1>
        <p className="text-base leading-relaxed text-slate-200">{t("contact.intro")}</p>
      </header>

      <div className="rounded-2xl border border-gold-500/30 bg-cosmic-950/70 p-5 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-gold-300">
          {t("contact.emailLabel")}
        </p>
        <a
          href="mailto:therashidarpan@gmail.com"
          className="mt-2 inline-block text-lg font-bold text-white underline decoration-gold-400 underline-offset-4 hover:text-gold-200"
        >
          therashidarpan@gmail.com
        </a>
        <p className="mt-2 text-xs text-slate-400">{t("contact.responseNote")}</p>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {topics.map((topic) => (
          <div
            key={topic.title}
            className="rounded-2xl border border-gold-500/20 bg-cosmic-950/60 p-4"
          >
            <h2 className="font-display text-base font-bold text-gold-200">{topic.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{topic.body}</p>
          </div>
        ))}
      </section>

      <div className="space-y-3 border-t border-gold-500/20 pt-5 text-center">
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
        <div className="flex flex-wrap justify-center gap-4 pt-2 text-sm">
          <Link to="/about" className="text-gold-300 underline hover:text-gold-200">
            {t("app.navAbout")}
          </Link>
          <Link to="/privacy" className="text-gold-300 underline hover:text-gold-200">
            {t("app.navPrivacy")}
          </Link>
          <Link to="/terms" className="text-gold-300 underline hover:text-gold-200">
            {t("app.navTerms")}
          </Link>
        </div>
      </div>
    </article>
  );
}

export default ContactPage;
