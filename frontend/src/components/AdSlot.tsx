import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

export type AdPlacement = "home-results" | "matching-result" | "guide";

// Slot ids come from env so ads can switch on without a code change.
// Until AdSense is approved the reserved space stays an honest placeholder.
const SLOT_IDS: Record<AdPlacement, string | undefined> = {
  "home-results": import.meta.env.VITE_ADSENSE_SLOT_HOME,
  "matching-result": import.meta.env.VITE_ADSENSE_SLOT_MATCHING,
  guide: import.meta.env.VITE_ADSENSE_SLOT_GUIDE,
};

export function AdSlot({ placement }: { placement: AdPlacement }) {
  const { t } = useTranslation();
  const pushed = useRef(false);
  const client = import.meta.env.VITE_ADSENSE_CLIENT as string | undefined;
  const slot = SLOT_IDS[placement];
  const enabled = Boolean(client && slot);

  useEffect(() => {
    if (!enabled || pushed.current) return;
    pushed.current = true;
    if (!document.querySelector('script[src*="adsbygoogle"]')) {
      const script = document.createElement("script");
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      document.head.appendChild(script);
    }
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers can stop the script; the page must keep working.
    }
  }, [enabled, client]);

  return (
    <aside
      aria-label={t("app.adLabel")}
      className="flex min-h-24 items-center justify-center rounded-2xl border border-dashed border-gold-500/25 bg-cosmic-950/60 px-4 py-4 text-center"
    >
      {enabled ? (
        <ins
          className="adsbygoogle block w-full"
          style={{ display: "block" }}
          data-ad-client={client}
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : (
        <span className="text-xs uppercase tracking-widest text-slate-500">
          {t("app.adLabel")}
        </span>
      )}
    </aside>
  );
}
