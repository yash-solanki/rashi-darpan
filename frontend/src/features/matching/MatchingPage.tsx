import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { usePageMeta } from "../../hooks/usePageMeta";

// Honest placeholder until real guna-milan matching is built.
// No scores are shown here so nothing looks like a real result.
export function MatchingPage() {
  const { t } = useTranslation();
  usePageMeta({ title: t("matching.metaTitle"), description: t("matching.body") });

  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-gold-500/25 bg-cosmic-900 px-6 py-10 text-center shadow-sm">
      <p className="text-gold-400" aria-hidden="true">☉ ✦ ☽</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-gold-200">
        {t("matching.title")}
      </h1>
      <p className="mt-2 inline-block rounded-full border border-gold-500/40 px-3 py-1 text-xs font-semibold text-gold-300">
        {t("matching.comingSoon")}
      </p>
      <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-300">
        {t("matching.body")}
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-lg bg-gold-gradient px-4 py-2.5 text-sm font-bold text-cosmic-950 hover:brightness-110"
      >
        {t("matching.cta")}
      </Link>
    </section>
  );
}
