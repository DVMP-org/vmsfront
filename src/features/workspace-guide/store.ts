"use client";

import { create } from "zustand";

interface WorkspaceGuideUiState {
  /** Workspace key the sidebar asked to reopen; cleared once the host reads it. */
  requestedKey: string | null;
  requestOpen: (key: string) => void;
  clearRequest: () => void;
  /** Destination that should start its module page guide once reached. */
  pageGuideRequest: { href: string; auto: boolean } | null;
  /** `auto` marks a module navigation click, which respects seen state. */
  requestPageGuide: (href: string, options?: { auto?: boolean }) => void;
  clearPageGuideRequest: () => void;
}

export const useWorkspaceGuideUi = create<WorkspaceGuideUiState>((set) => ({
  requestedKey: null,
  requestOpen: (requestedKey) => set({ requestedKey }),
  clearRequest: () => set({ requestedKey: null }),
  pageGuideRequest: null,
  requestPageGuide: (href, options) =>
    set({ pageGuideRequest: { href, auto: options?.auto ?? false } }),
  clearPageGuideRequest: () => set({ pageGuideRequest: null }),
}));
