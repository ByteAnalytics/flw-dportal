import { create } from "zustand";
import { clearAuthCookies } from "@/api/cookie-auth";
import { User } from "@/types";
import { normalizeUser } from "@/lib/auth";

// Tokens are never held in JavaScript: the backend issues them as httpOnly
// cookies (FLW-SEC-DPORTAL-FRONTEND F2/F3). This store only mirrors the
// user profile for rendering.
interface AuthState {
  user: User | null;
  isLoading: boolean;
  isHydrated: boolean;

  setUser: (user: User | null) => void;
  hydrate: (user: User | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isHydrated: false,

  setUser: (user) => {
    set({ user: normalizeUser(user) });
  },

  hydrate: (user) => {
    set({
      user: normalizeUser(user),
      isLoading: false,
      isHydrated: true,
    });
  },

  logout: () => {
    clearAuthCookies();
    set({
      user: null,
      isLoading: false,
      isHydrated: true,
    });
  },
}));
