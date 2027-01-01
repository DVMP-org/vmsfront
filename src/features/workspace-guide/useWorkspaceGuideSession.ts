"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { workspaceGuidePreferenceKey, useWorkspaceGuidePreference } from "./queries";
import {
  shouldAutoOpenGuide,
  updateWorkspaceGuideRecord,
  type WorkspaceGuidePreference,
  type WorkspaceGuideRecord,
} from "./state";
import { useWorkspaceGuideUi } from "./store";

/** Merge a record patch into the account preference and the cached copy. */
export function useWorkspaceGuideRecorder(
  workspaceKey: string | null,
  userId: string | null,
) {
  const queryClient = useQueryClient();
  return useCallback(
    (patch: WorkspaceGuideRecord) => {
      if (!workspaceKey) return;
      void updateWorkspaceGuideRecord(workspaceKey, patch)
        .then((next) =>
          queryClient.setQueryData(workspaceGuidePreferenceKey(userId), next),
        )
        .catch(() => {
          // The preference store is best-effort: the guide stays usable and may
          // offer itself again next visit when saving is unavailable.
        });
    },
    [queryClient, userId, workspaceKey],
  );
}

/**
 * Shared first-open lifecycle for a workspace guide: auto-open once on the
 * workspace home for this user and workspace, reopen on sidebar request, and
 * persist dismissal, resume step and completion to the account preference.
 */
export function useWorkspaceGuideSession({
  workspaceKey,
  isEligible,
  isHome,
  userId,
}: {
  workspaceKey: string | null;
  isEligible: boolean;
  isHome: boolean;
  userId: string | null;
}) {
  const preference = useWorkspaceGuidePreference(userId, isEligible);
  const requestedKey = useWorkspaceGuideUi((state) => state.requestedKey);
  const clearRequest = useWorkspaceGuideUi((state) => state.clearRequest);
  const activeGuide = useWorkspaceGuideUi((state) => state.activeGuide);
  const claimGuide = useWorkspaceGuideUi((state) => state.claimGuide);
  const releaseGuide = useWorkspaceGuideUi((state) => state.releaseGuide);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const autoOpenedFor = useRef<string | null>(null);
  const record = useWorkspaceGuideRecorder(workspaceKey, userId);
  const isOpen = isEligible && !!workspaceKey && openKey === workspaceKey;

  useEffect(() => {
    if (!workspaceKey || !isHome || !isEligible) return;
    if (!preference.isSuccess && !preference.isError) return;
    if (autoOpenedFor.current === workspaceKey) return;
    autoOpenedFor.current = workspaceKey;
    const stored: WorkspaceGuidePreference = preference.isSuccess
      ? preference.data
      : {};
    if (shouldAutoOpenGuide(stored, workspaceKey)) {
      setOpenKey(workspaceKey);
    }
  }, [
    workspaceKey,
    isHome,
    isEligible,
    preference.isSuccess,
    preference.isError,
    preference.data,
  ]);

  useEffect(() => {
    if (!workspaceKey || !requestedKey || !isEligible) return;
    if (requestedKey === workspaceKey) {
      setOpenKey(workspaceKey);
    }
    clearRequest();
  }, [workspaceKey, requestedKey, isEligible, clearRequest]);

  useEffect(() => {
    if (!isOpen) return;
    if (activeGuide && activeGuide !== "workspace") {
      setOpenKey(null);
      return;
    }
    if (activeGuide !== "workspace") {
      claimGuide("workspace");
    }
  }, [isOpen, activeGuide, claimGuide]);

  useEffect(() => {
    if (!isOpen) {
      releaseGuide("workspace");
    }
  }, [isOpen, releaseGuide]);

  useEffect(() => () => releaseGuide("workspace"), [releaseGuide]);

  const stored = workspaceKey ? preference.data?.[workspaceKey] : undefined;
  const lastStep = stored?.completedAt ? 0 : (stored?.lastStep ?? 0);

  return {
    isOpen,
    lastStep,
    dismiss: (lastStep: number) => {
      setOpenKey(null);
      record({ dismissedAt: new Date().toISOString(), lastStep });
    },
    complete: () => {
      setOpenKey(null);
      record({ completedAt: new Date().toISOString() });
    },
  };
}
