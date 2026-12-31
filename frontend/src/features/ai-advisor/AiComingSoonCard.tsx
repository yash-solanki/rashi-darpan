import { useState } from "react";
import { useTranslation } from "react-i18next";

import { pingAiAdvisorContract } from "../../api/client";
import type { LocaleCode } from "../../types/astro";

interface AiComingSoonCardProps {
  chartId?: string;
  locale: LocaleCode;
}

export function AiComingSoonCard({ chartId, locale }: AiComingSoonCardProps) {
  const { t } = useTranslation();
  const [contractStatus, setContractStatus] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function handleVerifyContract() {
    setChecking(true);
    try {
      const res = await pingAiAdvisorContract({
        chartId,
        question: "Phase 1 contract verification",
        locale,
      });
      setContractStatus(t("ai.contractVerified", { message: res.message }));
    } catch {
      setContractStatus(t("ai.contractFailed"));
    } finally {
      setChecking(false);
    }
  }

  return (
    <section className="rounded-2xl border border-gold-500/20 bg-cosmic-900/75 p-5 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white">{t("ai.title")}</h2>
        <span className="rounded-full border border-gold-500/40 bg-gold-500/10 px-2.5 py-0.5 text-xs font-semibold text-gold-300">
          {t("ai.badge")}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-300">
        {t("ai.description")}
      </p>

      <div className="mt-3 rounded-xl border border-gold-500/20 bg-cosmic-950/60 p-3 text-xs">
        <p className="font-medium text-slate-400">{t("ai.sampleHeading")}</p>
        <ul className="mt-1.5 space-y-1 text-slate-300">
          <li>• {t("ai.sample1")}</li>
          <li>• {t("ai.sample2")}</li>
        </ul>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          disabled
          readOnly
          value=""
          placeholder={t("ai.inputPlaceholder")}
          aria-label={t("ai.title")}
          className="flex-1 cursor-not-allowed rounded-lg border border-gold-500/20 bg-cosmic-950/70 px-3 py-2 text-xs text-slate-500 placeholder-slate-500"
        />
        <button
          type="button"
          disabled
          className="cursor-not-allowed rounded-lg border border-cosmic-600 bg-cosmic-800 px-4 py-2 text-xs font-medium text-slate-400"
        >
          {t("ai.askButton")}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>{t("ai.contractNote")}</span>
        <button
          type="button"
          onClick={() => void handleVerifyContract()}
          disabled={checking}
          className="rounded-md border border-cosmic-600 bg-cosmic-950 px-2.5 py-1 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white disabled:opacity-50"
        >
          {t("ai.verifyContract")}
        </button>
      </div>

      {contractStatus && (
        <p className="mt-2 rounded-lg border border-gold-500/20 bg-cosmic-950/80 px-3 py-2 text-xs text-slate-300">
          {contractStatus}
        </p>
      )}
    </section>
  );
}
