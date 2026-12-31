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
        <div className="mt-3">
          <label htmlFor="saved-kundli" className="block text-xs font-medium text-slate-300">
            {t("profiles.selectLabel")}
          </label>
          <div className="mt-1 flex gap-2">
            <select
              id="saved-kundli"
              value={activeId ?? ""}
              onChange={(e) => {
                const profile = profiles.find((p) => p.id === e.target.value);
                if (profile) onLoad(profile);
              }}
              className="box-border h-12 min-h-[3rem] w-full min-w-0 max-w-full flex-1 rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-2 text-sm text-white focus:border-gold-400 focus:outline-none"
            >
              <option value="" disabled>
                {t("profiles.choose")}
              </option>
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!activeId}
              onClick={() => {
                const profile = profiles.find((p) => p.id === activeId);
                if (profile) handleDelete(profile);
              }}
              className="box-border h-12 min-h-[3rem] shrink-0 rounded-lg border border-cosmic-600 bg-cosmic-800 px-3 py-2 text-xs font-medium text-slate-200 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("profiles.delete")}
            </button>
          </div>
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={currentDetails?.name || t("profiles.labelPlaceholder")}
          aria-label={t("profiles.labelPlaceholder")}
          className="box-border h-12 min-h-[3rem] w-full min-w-0 max-w-full flex-1 rounded-lg border border-cosmic-600 bg-cosmic-950 px-3 py-3 text-sm leading-5 text-white placeholder-slate-500 focus:border-gold-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={!currentDetails}
          className="box-border h-12 min-h-[3rem] shrink-0 rounded-lg bg-gold-gradient px-3 py-3 text-xs font-bold text-cosmic-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("profiles.save")}
        </button>
        <button
          type="button"
          onClick={onNew}
          className="box-border h-12 min-h-[3rem] shrink-0 rounded-lg border border-cosmic-600 bg-cosmic-800 px-3 py-3 text-xs font-medium text-slate-200 hover:text-white"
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
