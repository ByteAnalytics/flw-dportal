import { create } from "zustand";
import { clearAuthCookies } from "@/api/cookie-auth";
import { User } from "@/types";
import { normalizeUser } from "@/lib/auth";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  isHydrated: boolean;

  setUser: (user: User | null) => void;
  setAccessToken: (token: string | null) => void;
  setRefreshToken: (token: string | null) => void;
  hydrate: (
    user: User | null,
    accessToken: string | null,
    refreshToken: string | null,
  ) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isLoading: true,
  isHydrated: false,

  setUser: (user) => {
    set({ user: normalizeUser(user) });
  },

  setAccessToken: (token) => {
    set({ accessToken: token });
  },

  setRefreshToken: (token) => {
    set({ refreshToken: token });
  },

  hydrate: (user, accessToken = null, refreshToken = null) => {
    set({
      user: normalizeUser(user),
      accessToken,
      refreshToken,
      isLoading: false,
      isHydrated: true,
    });
  },

  logout: () => {
    clearAuthCookies();
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isLoading: false,
      isHydrated: true,
    });
  },
}));
