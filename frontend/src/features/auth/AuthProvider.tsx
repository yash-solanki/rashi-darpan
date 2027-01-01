import { useCallback, useMemo, useState, type ReactNode } from "react";

import { AuthContext } from "./authContext";
import { currentUser, logIn, logOut, signUp, type AuthUser } from "./authStore";

// One provider owns the session so header, form and profiles stay in sync.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => currentUser());

  const handleSignUp = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await signUp(name, email, password);
      if (typeof result === "string") return result;
      setUser(result);
      return null;
    },
    []
  );

  const handleLogIn = useCallback(async (email: string, password: string) => {
    const result = await logIn(email, password);
    if (typeof result === "string") return result;
    setUser(result);
    return null;
  }, []);

  const handleLogOut = useCallback(() => {
    logOut();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, signUp: handleSignUp, logIn: handleLogIn, logOut: handleLogOut }),
    [user, handleSignUp, handleLogIn, handleLogOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

