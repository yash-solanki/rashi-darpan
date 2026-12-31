import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { Navbar } from "./components/Navbar";
import { useUserPreferences } from "./hooks/useUserPreferences";
import { HomePage } from "./pages/HomePage";

// Lazy-load secondary SEO guide routes to keep the initial calculator bundle lean.
const GuidePage = lazy(() => import("./pages/GuidePage"));

export function App() {
  const { t } = useTranslation();
  const { system, setSystem, source, locale, setLocale } = useUserPreferences();

  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col text-slate-100">
        <Navbar
          system={system}
          source={source}
          locale={locale}
          onSystemChange={setSystem}
          onLocaleChange={setLocale}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-gold-500/20 bg-cosmic-900/60 p-6 text-sm text-slate-400">
                {t("guides.loading")}
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<HomePage system={system} locale={locale} />} />
              <Route
                path="/guides"
                element={<Navigate to={`/guides/${system}/aries`} replace />}
              />
              <Route
                path="/guides/:system/:signKey"
                element={<GuidePage locale={locale} />}
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>

        <footer className="border-t border-gold-500/20 bg-cosmic-950/60 py-4 text-center text-xs text-slate-500">
          {t("app.footerNote")}
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;
