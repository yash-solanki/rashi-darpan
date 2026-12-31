import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAuth } from "../auth/authContext";
import {
  deleteProfile,
  listProfiles,
  saveProfile,
  type KundliDetails,
  type KundliProfile,
} from "./profileStore";

interface ProfileBarProps {
  currentDetails: KundliDetails | null;
  activeId: string | null;
  onLoad: (profile: KundliProfile) => void;
  onNew: () => void;
}

// Switcher for saved kundlis: guests are prompted to log in to save.
// Profiles belong to the logged-in browser account only.
export function ProfileBar({ currentDetails, activeId, onLoad, onNew }: ProfileBarProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<KundliProfile[]>([]);
  const [label, setLabel] = useState("");
  const [savedNote, setSavedNote] = useState(false);

  useEffect(() => {
    setProfiles(user ? listProfiles(user.email) : []);
    setSavedNote(false);
  }, [user]);

  if (!user) {
    return (
      <section id="my-kundlis" className="scroll-mt-24 rounded-2xl border border-gold-500/20 bg-cosmic-900 p-4 text-xs leading-relaxed text-slate-400">
        {t("profiles.loginPrompt")}
      </section>
    );
  }

  function handleSave() {
    if (!user || !currentDetails) return;
    setProfiles(saveProfile(user.email, label, currentDetails));
    setLabel("");
    setSavedNote(true);
  }

  function handleDelete(profile: KundliProfile) {
    if (!user) return;
    setProfiles(deleteProfile(user.email, profile.id));
    if (profile.id === activeId) onNew();
  }

  return (
    <section id="my-kundlis" className="scroll-mt-24 rounded-2xl border border-gold-500/20 bg-cosmic-900 p-4">
      <h2 className="text-sm font-semibold text-white">{t("profiles.heading")}</h2>

      {profiles.length === 0 ? (
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          {t("profiles.empty")}
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {profiles.map((profile) => (
            <li key={profile.id} className="flex items-center">
              <button
                type="button"
                onClick={() => onLoad(profile)}
                aria-pressed={profile.id === activeId}
                className={`min-h-9 rounded-l-lg px-3 py-1.5 text-xs font-medium ${
                  profile.id === activeId
                    ? "bg-gold-gradient font-bold text-cosmic-950"
                    : "bg-cosmic-800 text-slate-200 hover:text-white"
                }`}
              >
                {profile.label}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(profile)}
                aria-label={t("profiles.deleteLabel", { label: profile.label })}
                className="min-h-9 min-w-9 rounded-r-lg bg-cosmic-800 px-2 py-1.5 text-xs text-slate-400 hover:text-rose-300"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex gap-2">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={currentDetails?.name || t("profiles.labelPlaceholder")}
          aria-label={t("profiles.labelPlaceholder")}
          className="min-w-0 flex-1 rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-gold-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={!currentDetails}
          className="rounded-lg bg-gold-gradient px-3 py-2 text-xs font-bold text-cosmic-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("profiles.save")}
        </button>
        <button
          type="button"
          onClick={onNew}
          className="rounded-lg border border-cosmic-600 bg-cosmic-800 px-3 py-2 text-xs font-medium text-slate-200 hover:text-white"
        >
          {t("profiles.addNew")}
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-slate-400">
        {savedNote ? t("profiles.saved") : t("profiles.saveHint")}
      </p>
    </section>
  );
}
