import { useCallback, useEffect, useState } from "react";
import { apiGet } from "../api/client";
import { AuthContext } from "./useAuth";

const TOKEN_STORAGE_KEY = "empee_access_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    setCustomer(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setUser(null);
      setCustomer(null);
      setLoading(false);
      return null;
    }

    try {
      const data = await apiGet("/api/auth/me");
      setUser(data.user || null);
      setCustomer(data.customer || null);
      return data;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) return;

    let cancelled = false;

    async function hydrateSession() {
      try {
        const data = await apiGet("/api/auth/me");
        if (cancelled) return;
        setUser(data.user || null);
        setCustomer(data.customer || null);
      } catch {
        if (cancelled) return;
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setUser(null);
        setCustomer(null);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    hydrateSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const loginWithSession = useCallback((authPayload) => {
    if (authPayload?.access_token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, authPayload.access_token);
    }
    setUser(authPayload?.user || null);
    setCustomer(authPayload?.customer || null);
    setLoading(false);
  }, []);

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        customer,
        loading,
        isAuthenticated: Boolean(user),
        loginWithSession,
        refreshProfile,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}