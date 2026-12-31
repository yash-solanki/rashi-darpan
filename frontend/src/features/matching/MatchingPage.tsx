import { useState } from "react";
import { useTranslation } from "react-i18next";

import { AdSlot } from "../../components/AdSlot";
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
              namePlaceholder={t(`matching.${key}NamePlaceholder`)}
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
      {result && <AdSlot placement="matching-result" />}
      <p className="mx-auto max-w-2xl text-center text-xs leading-relaxed text-slate-500">
        {t("matching.disclaimer")}
      </p>
    </section>
  );
}

// Detailed result: verdict band, both kundli summaries, dosha flags,
// and every koota with what it means and how it scored.
function MatchResult({ result }: { result: MatchResponse }) {
  const { t } = useTranslation();
  const verdict =
    result.total >= 32
      ? t("matching.verdictExcellent")
      : result.total >= 25
        ? t("matching.verdictVeryGood")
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

      <div className="mt-5 grid gap-3 text-sm text-slate-200 sm:grid-cols-2">
        {[result.boy, result.girl].map((person, i) => (
          <PersonCard key={`${person.name}-${i}`} person={person} />
        ))}
      </div>

      {(result.nadiDosha || result.bhakootDosha) && (
        <div className="mt-4 space-y-1 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">
          {result.nadiDosha && <p>⚠ {t("matching.nadiDosha")}</p>}
          {result.bhakootDosha && <p>⚠ {t("matching.bhakootDosha")}</p>}
        </div>
      )}

      <ul className="mt-5 space-y-3">
        {result.kootas.map((koota) => {
          const status =
            koota.obtained >= koota.max
              ? t("matching.statusFull")
              : koota.obtained > 0
                ? t("matching.statusPartial")
                : t("matching.statusZero");
          return (
            <li key={koota.key} className="text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-slate-200">
                <span className="font-semibold">
                  {t(`matching.kootas.${koota.key}`)}
                  <span className="ml-2 font-normal text-slate-400">
                    {t(`matching.kootaMeaning.${koota.key}`)}
                  </span>
                </span>
                <span>
                  {koota.obtained} / {koota.max}
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      koota.obtained >= koota.max
                        ? "bg-emerald-400/15 text-emerald-300"
                        : koota.obtained > 0
                          ? "bg-gold-400/15 text-gold-300"
                          : "bg-red-400/15 text-red-300"
                    }`}
                  >
                    {status}
                  </span>
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-cosmic-950">
                <div
                  className="h-full rounded-full bg-gold-gradient"
                  style={{ width: `${(koota.obtained / koota.max) * 100}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-5 rounded-xl bg-cosmic-950/50 p-3 text-sm leading-relaxed text-slate-300">
        {t("matching.guidance")}
      </p>
    </div>
  );
}

// One person's kundli snapshot: signs, nakshatra, Mars and running dasha.
function PersonCard({ person }: { person: MatchResponse["boy"] }) {
  const { t } = useTranslation();
  const dasha = person.currentDasha;
  const rows: [string, string][] = [
    [t("matching.lagna"), person.lagna],
    [t("matching.moonSign"), person.moonSign],
    [t("matching.sunSign"), person.sunSign],
    [
      t("matching.nakshatraLabel"),
      `${person.nakshatra} (${t("matching.pada")} ${person.pada})`,
    ],
    [
      t("matching.mars"),
      `${person.marsSign} · ${person.marsHouse} ${t("matching.house")}`,
    ],
  ];
  return (
    <div className="rounded-xl bg-cosmic-950/50 p-3">
      <p className="font-bold text-slate-100">{person.name}</p>
      <dl className="mt-2 space-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-slate-400">{label}</dt>
            <dd className="text-right font-medium text-slate-100">{value}</dd>
          </div>
        ))}
      </dl>
      {dasha && (
        <p className="mt-2 text-slate-300">
          {t("matching.currentDasha")}:{" "}
          <span className="font-medium text-gold-200">
            {t(`dasha.lords.${dasha.mahadashaLord}`)}
          </span>{" "}
          {t("dasha.mahadasha")} ({dasha.mahadashaStart} – {dasha.mahadashaEnd})
          {dasha.antardashaLord && (
            <>
              {" · "}
              {t(`dasha.lords.${dasha.antardashaLord}`)} ({dasha.antardashaStart} –{" "}
              {dasha.antardashaEnd})
            </>
          )}
        </p>
      )}
      <p className={`mt-2 ${person.mangalDosha ? "text-amber-300" : "text-emerald-300"}`}>
        {person.mangalDosha ? t("matching.mangalYes") : t("matching.mangalNo")}
      </p>
    </div>
  );
}
