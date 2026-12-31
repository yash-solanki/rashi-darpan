import { useState } from "react";
import { useTranslation } from "react-i18next";

import { matchKundli } from "../../api/client";
import { usePageMeta } from "../../hooks/usePageMeta";
import type {
  CalculateChartRequest,
  LocaleCode,
  MatchResponse,
} from "../../types/astro";
import { BirthDetailsForm } from "../chart/BirthDetailsForm";

// Real Ashtakoota matching: both birth details go to the backend, which
// computes Moon sign/nakshatra and scores the eight kootas out of 36.
export function MatchingPage({ locale }: { locale: LocaleCode }) {
  const { t } = useTranslation();
  const [boy, setBoy] = useState<CalculateChartRequest | null>(null);
  const [girl, setGirl] = useState<CalculateChartRequest | null>(null);
  const [result, setResult] = useState<MatchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  usePageMeta({ title: t("matching.metaTitle"), description: t("matching.body") });

  async function handleMatch() {
    if (!boy || !girl) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await matchKundli({ boy, girl }));
    } catch {
      setError(t("matching.error"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="text-center">
        <p className="text-gold-400" aria-hidden="true">☉ ✦ ☽</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-gold-200">
          {t("matching.title")}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-300">{t("matching.body")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {(
          [
            ["boy", setBoy, boy],
            ["girl", setGirl, girl],
          ] as const
        ).map(([key, setter, value]) => (
          <div
            key={key}
            className="rounded-2xl border border-gold-500/20 bg-cosmic-900 p-4 shadow-sm sm:p-6"
          >
            <h2 className="font-display text-xl font-bold text-gold-200">
              {t(`matching.${key}`)}
              {value && <span className="ml-2 text-sm text-emerald-300">✓ {value.name}</span>}
            </h2>
            <BirthDetailsForm
              locale={locale}
              loading={loading}
              error={null}
              submitLabel={t("matching.saveDetails")}
              onSubmit={async (payload) => setter({ ...payload, locale })}
            />
          </div>
        ))}
      </div>

      <div className="text-center">
        <button
          type="button"
          disabled={!boy || !girl || loading}
          onClick={handleMatch}
          className="rounded-lg bg-gold-gradient px-6 py-3 text-base font-bold text-cosmic-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? t("matching.matching") : t("matching.matchButton")}
        </button>
        {!boy || !girl ? (
          <p className="mt-2 text-xs text-slate-400">{t("matching.fillBoth")}</p>
        ) : null}
        {loading && (
          <p className="mt-2 animate-pulse text-sm text-gold-300">{t("matching.slowHint")}</p>
        )}
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      </div>

      {result && <MatchResult result={result} />}
      <p className="mx-auto max-w-2xl text-center text-xs leading-relaxed text-slate-500">
        {t("matching.disclaimer")}
      </p>
    </section>
  );
}

// Score summary with per-koota bars and the basic Mangal dosha note.
function MatchResult({ result }: { result: MatchResponse }) {
  const { t } = useTranslation();
  const verdict =
    result.total >= 28
      ? t("matching.verdictExcellent")
      : result.total >= 18
        ? t("matching.verdictGood")
        : t("matching.verdictLow");
  return (
    <div className="rounded-2xl border border-gold-500/25 bg-cosmic-900 p-4 shadow-sm sm:p-6">
      <div className="text-center">
        <p className="font-display text-5xl font-bold text-gold-200">
          {result.total}
          <span className="text-2xl text-slate-400"> / {result.max}</span>
        </p>
        <p className="mt-1 text-sm font-semibold text-gold-300">{verdict}</p>
      </div>
      <div className="mt-4 grid gap-3 text-sm text-slate-200 sm:grid-cols-2">
        {[result.boy, result.girl].map((person) => (
          <div key={person.name} className="rounded-xl bg-cosmic-950/50 p-3">
            <p className="font-bold text-slate-100">{person.name}</p>
            <p>
              {person.moonSign} · {person.nakshatra} ({t("matching.pada")} {person.pada})
            </p>
            <p className={person.mangalDosha ? "text-amber-300" : "text-emerald-300"}>
              {person.mangalDosha ? t("matching.mangalYes") : t("matching.mangalNo")}
            </p>
          </div>
        ))}
      </div>
      <ul className="mt-5 space-y-2">
        {result.kootas.map((koota) => (
          <li key={koota.key} className="text-sm">
            <div className="flex justify-between text-slate-200">
              <span>{t(`matching.kootas.${koota.key}`)}</span>
              <span>
                {koota.obtained} / {koota.max}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-cosmic-950">
              <div
                className="h-full rounded-full bg-gold-gradient"
                style={{ width: `${(koota.obtained / koota.max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
