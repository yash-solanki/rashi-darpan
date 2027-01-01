import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { inputClass, primaryButtonClass } from "../../components/formStyles";
import { useAuth } from "./authContext";

// Header entry point: clean profile dropdown when signed in, or Log in / Sign up buttons.
// Accounts stay in the browser only, so no credentials hit the server.
export function AuthMenu() {
  const { t } = useTranslation();
  const { user, signUp, logIn, logOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    function onDocClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setDropdownOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [dropdownOpen]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const failure =
      mode === "signup"
        ? await signUp(name, email, password)
        : await logIn(email, password);
    setBusy(false);
    if (failure) {
      setError(t(`auth.error.${failure}`));
      return;
    }
    setPassword("");
    setOpen(false);
    setDropdownOpen(false);
  }

  if (user) {
    return (
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen((prev) => !prev)}
          aria-expanded={dropdownOpen}
          aria-haspopup="menu"
          className="flex min-h-12 items-center gap-2 whitespace-nowrap rounded-xl border border-gold-500/35 bg-cosmic-900 px-3.5 py-2 text-sm font-medium text-gold-200 hover:border-gold-400"
        >
          <span>{user.name}</span>
          <span aria-hidden="true" className="text-xs text-slate-400">
            ▾
          </span>
        </button>

        {dropdownOpen && (
          <div
            role="menu"
            className="absolute right-0 top-14 z-30 min-w-48 rounded-2xl border border-gold-500/25 bg-cosmic-900 p-2 shadow-xl"
          >
            <p className="border-b border-cosmic-700 px-3 py-2 text-xs text-slate-400">
              {user.email}
            </p>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setDropdownOpen(false);
                logOut();
              }}
              className="mt-1 flex min-h-12 w-full items-center whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-200 hover:bg-cosmic-800 hover:text-white"
            >
              {t("auth.logout")}
            </button>
          </div>
        )}
      </div>
    );
  }

  // Both entry points stay visible so first-time users find sign up.
  // Opening the dialog preselects the tab they tapped.
  function openWith(nextMode: "login" | "signup") {
    setMode(nextMode);
    setError(null);
    setOpen(true);
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => openWith("login")}
          className="min-h-12 whitespace-nowrap rounded-xl border border-cosmic-600 bg-cosmic-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:text-white"
        >
          {t("auth.login")}
        </button>
        <button
          type="button"
          onClick={() => openWith("signup")}
          className="min-h-12 whitespace-nowrap rounded-xl bg-gold-gradient px-3.5 py-2 text-sm font-bold text-cosmic-950 hover:brightness-110"
        >
          {t("auth.signupShort")}
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-4"
          onClick={() => setOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t(mode === "signup" ? "auth.signupTitle" : "auth.loginTitle")}
            className="box-border w-full min-w-0 max-w-sm rounded-2xl border border-gold-500/25 bg-cosmic-900 p-5 shadow-sm"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="font-display text-lg font-bold text-gold-200">
              {t(mode === "signup" ? "auth.signupTitle" : "auth.loginTitle")}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              {t("auth.browserOnlyNote")}
            </p>

            <div role="tablist" className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-cosmic-600 bg-cosmic-950 p-1">
              {(["login", "signup"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={mode === tab}
                  onClick={() => {
                    setMode(tab);
                    setError(null);
                  }}
                  className={`min-h-9 rounded-md px-3 py-1.5 text-xs font-bold ${
                    mode === tab
                      ? "bg-gold-gradient text-cosmic-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {t(tab === "login" ? "auth.login" : "auth.signupShort")}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {mode === "signup" && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300">
                    {t("auth.nameLabel")}
                  </label>
                  <input
                    id="auth-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}
              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300">
                  {t("auth.emailLabel")}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                  {t("auth.passwordLabel")}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                />
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950 px-3 py-2 text-xs text-rose-200">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className={primaryButtonClass}
              >
                {t(mode === "signup" ? "auth.signup" : "auth.login")}
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
