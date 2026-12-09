import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import { Residency, BrandingConfig, Organization } from "@/types";
import { deleteCookie, setCookie } from "@/lib/cookies";

const serverStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

interface AppState {
  selectedSite: { id: string; name: string } | null;
  setSelectedSite: (site: { id: string; name: string } | null) => void;
  organization: Organization | null;
  selectedResidency: Residency | null;
  branding: BrandingConfig | null;
  setSelectedResidency: (residency: Residency | null) => void;
  setBranding: (branding: BrandingConfig) => void;
  setSelectedOrganization: (organization: Organization | null) => void;
  resetTenantContext: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      selectedSite: null,
      setSelectedSite: (selectedSite) => set({ selectedSite }),
      organization: null,
      selectedResidency: null,
      branding: null,
      setSelectedResidency: (residency) =>
        set({ selectedResidency: residency }),
      setSelectedOrganization: (organization) => {
        const currentOrg = get().organization;
        const isDifferentOrg =
          !organization || currentOrg?.id !== organization.id;
        if (organization?.slug) {
          setCookie("selected-organization", organization.slug, 30);
        } else {
          deleteCookie("selected-organization");
        }
        set((state) => ({
          organization,
          selectedSite: isDifferentOrg ? null : state.selectedSite,
        }));
      },
      setBranding: (branding) => set({ branding }),
      resetTenantContext: () => {
        deleteCookie("selected-organization");
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem("app-storage");
          // Remove the old browser-wide context store once, so it cannot
          // repopulate a Site in a fresh tab after an upgrade.
          window.localStorage.removeItem("app-storage");
        }
        set({
          selectedSite: null,
          organization: null,
          selectedResidency: null,
          branding: null,
        });
      },
    }),
    {
      name: "app-storage",
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? serverStorage : window.sessionStorage,
      ),
    },
  ),
);
