// Derives a persistent client identity (account hash when signed in, device ID in localStorage
// otherwise) so mobile IP switches never reset or scramble the daily AI question quota.

const DEVICE_ID_KEY = "rd.aiDeviceId.v1";
const VALID_DEVICE_RE = /^dev:[a-zA-Z0-9_-]{8,80}$/;

function randomHexBytes(count: number): string {
  const bytes = new Uint8Array(count);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && VALID_DEVICE_RE.test(existing)) {
      return existing;
    }
  } catch {
    // Ignore storage access errors and use an ephemeral identifier.
  }

  const rawId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : randomHexBytes(16);
  const created = `dev:${rawId}`;

  try {
    localStorage.setItem(DEVICE_ID_KEY, created);
  } catch {
    // Storage may be restricted in private browsing; return the generated ID anyway.
  }
  return created;
}

export async function resolveAiUserIdentity(email?: string | null): Promise<string> {
  const normalized = email?.trim().toLowerCase();
  if (normalized && typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(normalized);
      const digest = await crypto.subtle.digest("SHA-256", encoded);
      const hex = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0")
      ).join("");
      return `acct:${hex}`;
    } catch {
      return getOrCreateDeviceId();
    }
  }
  return getOrCreateDeviceId();
}
