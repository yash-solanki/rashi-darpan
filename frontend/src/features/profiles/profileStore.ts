// Saved kundlis per browser account, stored only in localStorage.
// Each profile keeps the birth details needed to recalculate its chart.
export interface KundliDetails {
  name: string;
  dateOfBirth: string;
  timeOfBirth: string;
  placeOfBirth: string;
  latitude: number;
  longitude: number;
}

export interface KundliProfile {
  id: string;
  label: string;
  details: KundliDetails;
}

const PROFILES_KEY = "rd.profiles.v1";

type ProfilesByEmail = Record<string, KundliProfile[]>;

function readAll(): ProfilesByEmail {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    return raw ? (JSON.parse(raw) as ProfilesByEmail) : {};
  } catch {
    return {};
  }
}

export function listProfiles(email: string): KundliProfile[] {
  return readAll()[email] ?? [];
}

// Saving the same label updates that kundli instead of duplicating it.
export function saveProfile(
  email: string,
  label: string,
  details: KundliDetails
): KundliProfile[] {
  const all = readAll();
  const profiles = all[email] ?? [];
  const cleanLabel = label.trim() || details.name;
  const existing = profiles.find(
    (profile) => profile.label.toLowerCase() === cleanLabel.toLowerCase()
  );
  const next = existing
    ? profiles.map((profile) =>
        profile.id === existing.id ? { ...profile, label: cleanLabel, details } : profile
      )
    : [
        ...profiles,
        { id: crypto.randomUUID(), label: cleanLabel, details },
      ];
  localStorage.setItem(PROFILES_KEY, JSON.stringify({ ...all, [email]: next }));
  return next;
}

export function deleteProfile(email: string, id: string): KundliProfile[] {
  const all = readAll();
  const next = (all[email] ?? []).filter((profile) => profile.id !== id);
  localStorage.setItem(PROFILES_KEY, JSON.stringify({ ...all, [email]: next }));
  return next;
}
