import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type {
  AstrologySystem,
  GeoDetectionResponse,
  LocaleCode,
} from "../types/astro";

const SYSTEM_STORAGE_KEY = "astro.preferredSystem";
const LOCALE_STORAGE_KEY = "astro.locale";

export type SystemSource = "manual" | "geo" | "timezone";

function readStoredSystem(): AstrologySystem | null {
  try {
    const stored = window.localStorage.getItem(SYSTEM_STORAGE_KEY);
    if (stored === "vedic" || stored === "western") {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function detectTimezoneFallback(): AstrologySystem {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz === "Asia/Kolkata" ? "vedic" : "western";
  } catch {
    return "western";
  }
}

/**
 * Resolves the user's preferred astrology system (localStorage -> Cloudflare /api/geo -> Intl TZ)
 * and keeps both system and locale preferences synced with localStorage.
 */
export function useUserPreferences() {
  const { i18n } = useTranslation();
  const initialStored = readStoredSystem();

  const [system, setSystemState] = useState<AstrologySystem>(
    () => initialStored ?? detectTimezoneFallback()
  );
  const [source, setSource] = useState<SystemSource>(() =>
    initialStored ? "manual" : "timezone"
  );

  const locale: LocaleCode = i18n.language.startsWith("hi") ? "hi" : "en";

  useEffect(() => {
    // Manual preference saved in localStorage always takes priority over geo-detection.
    // Skip /api/geo in local Vite dev so initial load produces zero 404 network requests.
    if (readStoredSystem() !== null || import.meta.env.DEV) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function detectViaPagesGeo() {
      try {
        const res = await fetch("/api/geo", {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!res.ok) {
          return;
        }
        const contentType = res.headers.get("content-type") ?? "";
        if (!contentType.includes("application/json")) {
          return;
        }
        const data = (await res.json()) as Partial<GeoDetectionResponse>;
        if (
          !cancelled &&
          (data.defaultSystem === "vedic" || data.defaultSystem === "western")
        ) {
          setSystemState(data.defaultSystem);
          setSource("geo");
        }
      } catch {
        // Local Vite dev lacks /api/geo; retain Intl timezone fallback quietly.
      }
    }

    void detectViaPagesGeo();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const setSystem = useCallback((next: AstrologySystem) => {
    setSystemState(next);
    setSource("manual");
    try {
      window.localStorage.setItem(SYSTEM_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLocale = useCallback(
    (next: LocaleCode) => {
      void i18n.changeLanguage(next);
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
    },
    [i18n]
  );

  return { system, setSystem, source, locale, setLocale };
}
