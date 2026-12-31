// Browser-only accounts: users and session live in localStorage, no server.
// Passwords are salted SHA-256 hashes, never stored or sent in plain text.
export interface AuthUser {
  name: string;
  email: string;
}

interface StoredUser extends AuthUser {
  salt: string;
  passwordHash: string;
}

const USERS_KEY = "rd.users.v1";
const SESSION_KEY = "rd.session.v1";

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

// Salt per user so identical passwords do not produce identical hashes.
async function hashPassword(salt: string, password: string) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function randomSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export type AuthError = "exists" | "invalid" | "weak";

export async function signUp(
  name: string,
  email: string,
  password: string
): Promise<AuthUser | AuthError> {
  const cleanEmail = normalizeEmail(email);
  if (password.length < 6) return "weak";
  const users = readUsers();
  if (users.some((user) => user.email === cleanEmail)) return "exists";
  const salt = randomSalt();
  const user: StoredUser = {
    name: name.trim(),
    email: cleanEmail,
    salt,
    passwordHash: await hashPassword(salt, password),
  };
  writeUsers([...users, user]);
  localStorage.setItem(SESSION_KEY, cleanEmail);
  return { name: user.name, email: user.email };
}

export async function logIn(
  email: string,
  password: string
): Promise<AuthUser | AuthError> {
  const cleanEmail = normalizeEmail(email);
  const user = readUsers().find((entry) => entry.email === cleanEmail);
  if (!user) return "invalid";
  const hash = await hashPassword(user.salt, password);
  if (hash !== user.passwordHash) return "invalid";
  localStorage.setItem(SESSION_KEY, cleanEmail);
  return { name: user.name, email: user.email };
}

export function logOut() {
  localStorage.removeItem(SESSION_KEY);
}

// Restore the saved session on reload so users stay logged in.
export function currentUser(): AuthUser | null {
  const email = localStorage.getItem(SESSION_KEY);
  if (!email) return null;
  const user = readUsers().find((entry) => entry.email === email);
  return user ? { name: user.name, email: user.email } : null;
}
