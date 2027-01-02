import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { Footer } from "./components/Footer";
import { Navbar } from "./components/Navbar";
import { AuthProvider } from "./features/auth/AuthProvider";
import { useUserPreferences } from "./hooks/useUserPreferences";
import { HomePage } from "./pages/HomePage";

// Lazy-load secondary SEO guide routes to keep the initial calculator bundle lean.
const GuidePage = lazy(() => import("./pages/GuidePage"));
const LearnIndexPage = lazy(() => import("./pages/LearnIndexPage"));
const LearnArticlePage = lazy(() => import("./pages/LearnArticlePage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const MatchingPage = lazy(() =>
  import("./features/matching/MatchingPage").then((m) => ({ default: m.MatchingPage }))
);

export function App() {
  const { t } = useTranslation();
  const { system, setSystem, locale, setLocale } = useUserPreferences();

  return (
    <AuthProvider>
    <BrowserRouter>
      <div className="flex min-h-screen flex-col text-slate-100">
        <Navbar
          system={system}
          locale={locale}
          onLocaleChange={setLocale}
        />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-gold-500/20 bg-cosmic-900 p-6 text-sm text-slate-400">
                {t("guides.loading")}
              </div>
            }
          >
            <Routes>
              <Route
                path="/"
                element={<HomePage system={system} onSystemChange={setSystem} locale={locale} />}
              />
              <Route path="/matching" element={<MatchingPage locale={locale} />} />
              <Route path="/learn" element={<LearnIndexPage locale={locale} />} />
              <Route path="/learn/:slug" element={<LearnArticlePage locale={locale} />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/privacy" element={<LegalPage pageKey="privacy" />} />
              <Route path="/terms" element={<LegalPage pageKey="terms" />} />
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
        <Footer />

      </div>
    </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
