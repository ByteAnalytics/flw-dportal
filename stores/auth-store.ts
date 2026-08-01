import { create } from "zustand";
import { authService } from "@/api/auth-service";
import { User } from "@/types";
import { normalizeUser } from "@/lib/auth";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  isHydrated: boolean;

  setUser: (user: User | null) => void;
  setAccessToken: (token: string | null) => void;
  clearAccessToken: () => void;
  hydrate: (user: User | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isLoading: true,
  isHydrated: false,

  setUser: (user) => {
    set({ user: normalizeUser(user) });
  },

  setAccessToken: (token) => {
    set({ accessToken: token });
  },

  clearAccessToken: () => {
    set({ accessToken: null });
  },

  hydrate: (user) => {
    set({
      user: normalizeUser(user),
      isLoading: false,
      isHydrated: true,
    });
  },

  logout: async () => {
    try {
      await authService.logout();
    } finally {
      set({
        accessToken: null,
        user: null,
        isLoading: false,
        isHydrated: true,
      });
    }
  },
}));
