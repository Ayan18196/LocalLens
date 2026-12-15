import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as authApi from "../api/auth.js";
import { onUnauthorized } from "../api/client.js";
import { clearSession, getStoredUser, getToken, saveSession } from "../api/session.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (getToken() ? getStoredUser() : null));
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  
  useEffect(() => onUnauthorized(() => {
    if (getToken()) {
      setSessionExpired(true);
      logout();
    }
  }), [logout]);

  const login = useCallback(async (email, password) => {
    const { accessToken, user: signedIn } = await authApi.login({ email, password });
    saveSession(accessToken, signedIn);
    setUser(signedIn);
    setSessionExpired(false);
    return signedIn;
  }, []);

  const register = useCallback(async (fields) => {
    await authApi.register(fields);
    return login(fields.email, fields.password);
  }, [login]);

  const updateUser = useCallback((next) => {
    saveSession(null, next);
    setUser(next);
  }, []);

  const value = useMemo(
    () => ({ user, login, register, logout, updateUser, sessionExpired, clearExpired: () => setSessionExpired(false) }),
    [user, login, register, logout, updateUser, sessionExpired],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}


export function homeFor(user) {
  if (user?.role === "admin") return "/admin";
  if (user?.role === "host") return "/host";
  return "/experiences";
}