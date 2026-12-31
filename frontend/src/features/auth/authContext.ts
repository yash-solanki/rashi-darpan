import { createContext, useContext } from "react";

import type { AuthError, AuthUser } from "./authStore";

export interface AuthContextValue {
  user: AuthUser | null;
  signUp: (name: string, email: string, password: string) => Promise<AuthError | null>;
  logIn: (email: string, password: string) => Promise<AuthError | null>;
  logOut: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
