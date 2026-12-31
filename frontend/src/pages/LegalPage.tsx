import { useTranslation } from "react-i18next";

import { usePageMeta } from "../hooks/usePageMeta";

// Shared layout for Privacy and Terms so both legal pages stay consistent.
// Section text lives in i18n; this component only renders the structure.
export function LegalPage({ pageKey }: { pageKey: "privacy" | "terms" }) {
  const { t } = useTranslation();
  usePageMeta({
    title: t(`legal.${pageKey}MetaTitle`),
    description: t(`legal.${pageKey}Intro`),
  });
  const sections = t(`legal.${pageKey}Sections`, {
    returnObjects: true,
  }) as { heading: string; body: string }[];

  return (
    <section className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-gold-500/25 bg-cosmic-900 px-4 py-8 shadow-card sm:px-8">
      <h1 className="text-center font-display text-3xl font-bold text-gold-200 sm:text-4xl">
        {t(`legal.${pageKey}Title`)}
      </h1>
      <p className="text-center text-sm text-slate-400">{t("legal.updated")}</p>
      <p className="text-base leading-relaxed text-slate-200">
        {t(`legal.${pageKey}Intro`)}
      </p>
      {sections.map((section) => (
        <div key={section.heading} className="space-y-2">
          <h2 className="font-display text-xl font-bold text-gold-200">
            {section.heading}
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">{section.body}</p>
        </div>
      ))}
      <p className="text-sm leading-relaxed text-slate-300">
        {t("legal.contact")}{" "}
        <a
          href="mailto:therashidarpan@gmail.com"
          className="font-medium text-gold-300 underline"
        >
          therashidarpan@gmail.com
        </a>
      </p>
    </section>
  );
}

export default LegalPage;
