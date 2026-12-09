import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import { UserProfile } from "@/types";
import { setCookie, deleteCookie, getCookie } from "@/lib/cookies";
import { useAppStore } from "@/store/app-store";

const serverStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  _hasHydrated: boolean;
  setAuth: (user: UserProfile, token: string) => void;
  clearAuth: () => void;
  updateUser: (user: Partial<UserProfile>) => void;
  setHydrated: (state: boolean) => void;
  syncFromCookie: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      _hasHydrated: false,
      setAuth: (user, token) => {
        setCookie("auth-token", token, 7);
        set({ user, token, isAuthenticated: true });
      },
      clearAuth: () => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("vms:auth-clearing", {
              detail: {
                userId: get().user?.id,
                token: get().token,
              },
            }),
          );
        }
        useAppStore.getState().resetTenantContext();
        deleteCookie("auth-token");
        localStorage.removeItem("vms_admin_profile");
        set({ user: null, token: null, isAuthenticated: false });
      },
      updateUser: (userData) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...userData } : null,
        })),
      setHydrated: (state) => set({ _hasHydrated: state }),
      // Sync auth state from cookie (for cross-subdomain support)
      syncFromCookie: () => {
        const cookieToken = getCookie("auth-token");
        const state = get();
        const currentToken = state.token;

        // The shared cookie is authoritative across subdomains.
        // Discard a persisted identity that belongs to another token.
        if (cookieToken) {
          set({
            token: cookieToken,
            user: currentToken === cookieToken ? state.user : null,
            isAuthenticated: true,
          });
          localStorage.removeItem("token");
        }
        // If no cookie token but we think we're authenticated, clear state
        else if (state.isAuthenticated || currentToken) {
          set({ user: null, token: null, isAuthenticated: false });
        }
      },
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? serverStorage : window.localStorage,
      ),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
        // After hydration, sync from cookie for cross-subdomain support
        state?.syncFromCookie();
      },
    },
  ),
);
