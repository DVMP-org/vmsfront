"use client";

import { create } from "zustand";

export type GuideSurface = "workspace" | "page";

export interface PageGuideRequest {
  href: string;
  auto: boolean;
  /** Start at the create step and open the page's create control on arrival. */
  startAt?: "create";
}

interface WorkspaceGuideUiState {
  /** Workspace key the sidebar asked to reopen; cleared once the host reads it. */
  requestedKey: string | null;
  requestOpen: (key: string) => void;
  clearRequest: () => void;
  /** Destination that should start its module page guide once reached. */
  pageGuideRequest: PageGuideRequest | null;
  /** `auto` marks a module navigation click, which respects seen state. */
  requestPageGuide: (
    href: string,
    options?: { auto?: boolean; startAt?: "create" },
  ) => void;
  clearPageGuideRequest: () => void;
  /**
   * Only one guide surface may be open at a time. The setup wizard and a page
   * guide claim this slot while they are visible and release it on close.
   */
  activeGuide: GuideSurface | null;
  claimGuide: (surface: GuideSurface) => void;
  releaseGuide: (surface: GuideSurface) => void;
}

export const useWorkspaceGuideUi = create<WorkspaceGuideUiState>((set) => ({
  requestedKey: null,
  requestOpen: (requestedKey) =>
    set({
      requestedKey,
      activeGuide: "workspace",
      pageGuideRequest: null,
    }),
  clearRequest: () => set({ requestedKey: null }),
  pageGuideRequest: null,
  requestPageGuide: (href, options) =>
    set({
      pageGuideRequest: {
        href,
        auto: options?.auto ?? false,
        ...(options?.startAt ? { startAt: options.startAt } : {}),
      },
    }),
  clearPageGuideRequest: () => set({ pageGuideRequest: null }),
  activeGuide: null,
  claimGuide: (surface) =>
    set((state) =>
      state.activeGuide === surface
        ? state
        : {
            activeGuide: surface,
            ...(surface === "workspace" ? { pageGuideRequest: null } : {}),
          },
    ),
  releaseGuide: (surface) =>
    set((state) =>
      state.activeGuide === surface ? { activeGuide: null } : state,
    ),
}));
