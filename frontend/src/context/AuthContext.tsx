import { useCallback, useEffect, useState, type ReactNode } from "react";
import api from "../services/api";
import type { AuthTokenResponse, User } from "../types";
import { AuthContext } from "./useAuth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("access_token")
  );
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(token));

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;

    api
      .get<User>("/auth/me")
      .then((response) => {
        if (!cancelled) {
          setUser(response.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem("access_token");
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<AuthTokenResponse>("/auth/login", {
      email: email.trim(),
      password,
    });

    const accessToken = response.data.access_token;
    localStorage.setItem("access_token", accessToken);
    setLoading(true);
    setToken(accessToken);
  }, []);

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      await api.post("/auth/register", {
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
    },
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem("access_token");
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token),
        loading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
