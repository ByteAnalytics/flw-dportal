"use client";

import { useEffect } from "react";
import apiClient from "@/api/client";
import {
  getAccessTokenCookie,
  getAuthSessionFlag,
  getRefreshTokenCookie,
} from "@/api/cookie-auth";
import { useAuthStore } from "@/stores/auth-store";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { hydrate, isHydrated, setAccessToken, setRefreshToken } =
    useAuthStore();

  useEffect(() => {
    async function initAuth() {
      const hasSessionFlag = getAuthSessionFlag();
      const accessToken = getAccessTokenCookie();
      const refreshToken = getRefreshTokenCookie();

      if (!hasSessionFlag) {
        hydrate(null, null, null);
        return;
      }

      if (accessToken) {
        setAccessToken(accessToken);
      }

      if (refreshToken) {
        setRefreshToken(refreshToken);
      }

      try {
        const response = await apiClient.get("/users/me");
        const user = response.data?.data || response.data;
        const currentAuth = useAuthStore.getState();

        hydrate(
          user,
          currentAuth.accessToken ?? accessToken,
          currentAuth.refreshToken ?? refreshToken,
        );
      } catch (error) {
        console.error("Auth hydration failed:", error);
        hydrate(null, null, null);
      }
    }

    if (!isHydrated) {
      initAuth();
    }
  }, [hydrate, isHydrated, setAccessToken, setRefreshToken]);

  return <>{children}</>;
}
