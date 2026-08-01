"use client";

import { useEffect } from "react";
import axios from "axios";
import apiClient from "@/api/client";
import { useAuthStore } from "@/stores/auth-store";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { hydrate, isHydrated } = useAuthStore();

  useEffect(() => {
    async function initAuth() {
      try {
        const response = await apiClient.get("/auth/users/me");
        const user = response.data?.data || response.data;
        hydrate(user);
      } catch (error) {
        if (
          !axios.isAxiosError(error) ||
          ![401, 403, 404].includes(error.response?.status ?? 0)
        ) {
          console.warn("Auth hydration failed:", error);
        }
        hydrate(null);
      }
    }

    if (!isHydrated) {
      void initAuth();
    }
  }, [hydrate, isHydrated]);

  return <>{children}</>;
}
