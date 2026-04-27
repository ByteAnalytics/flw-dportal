"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/stores/auth-store";
import apiClient from "@/api/client";
import { getAuthSessionFlag, getCookie } from "cookies-next";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { hydrate, isHydrated } = useAuthStore();

  useEffect(() => {
    async function initAuth() {
      const hasSessionFlag = getAuthSessionFlag();
      const accessToken = getCookie("access_token");

      if (hasSessionFlag && accessToken) {
        try {
          const response = await apiClient.get("/users/me");
          const user = response.data?.data || response.data;
          hydrate(user, accessToken, null);
        } catch (error) {
          console.error("Auth hydration failed:", error);
          hydrate(null, null, null);
        }
      } else {
        hydrate(null, null, null);
      }
    }

    if (!isHydrated) {
      initAuth();
    }
  }, [hydrate, isHydrated]);

  return <>{children}</>;
}
