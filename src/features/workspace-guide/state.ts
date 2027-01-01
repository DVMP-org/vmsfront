import {
  getUserPreference,
  setUserPreference,
} from "@/features/user-preferences/api";

import type { WorkspaceGuideKind } from "./model";

/** One account-level preference holds every workspace's guide record. */
export const WORKSPACE_GUIDE_PREFERENCE_KEY = "workspace-guide.v1";

export interface WorkspaceGuideRecord {
  dismissedAt?: string;
  completedAt?: string;
  lastStep?: number;
}

export type WorkspaceGuidePreference = Record<string, WorkspaceGuideRecord>;

export function workspaceGuideKey(
  kind: WorkspaceGuideKind,
  workspaceId: string,
): string {
  return `${kind}:${workspaceId}`;
}

/** One page guide record per Site and guided module page. */
export function workspaceModuleGuideKey(
  siteId: string,
  guideId: string,
): string {
  return `site:${siteId}:module:${guideId}`;
}

/** One page guide record per new-organization onboarding page. */
export function organizationOnboardingGuideKey(guideId: string): string {
  return `onboarding:${guideId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The stored value is client JSON that may predate this version. Keep only
 * well-formed records so one bad entry cannot hide the rest.
 */
export function parseWorkspaceGuidePreference(
  value: unknown,
): WorkspaceGuidePreference {
  if (!isRecord(value)) return {};
  const preference: WorkspaceGuidePreference = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!isRecord(entry)) continue;
    const record: WorkspaceGuideRecord = {};
    for (const field of ["dismissedAt", "completedAt"] as const) {
      if (typeof entry[field] === "string") {
        record[field] = entry[field];
      }
    }
    const lastStep = entry.lastStep;
    if (
      typeof lastStep === "number" &&
      Number.isInteger(lastStep) &&
      lastStep >= 0
    ) {
      record.lastStep = lastStep;
    }
    preference[key] = record;
  }
  return preference;
}

/** First-run opens only when this user has never closed this workspace's guide. */
export function shouldAutoOpenGuide(
  preference: WorkspaceGuidePreference,
  key: string,
): boolean {
  const record = preference[key];
  return !record?.dismissedAt && !record?.completedAt;
}

export async function loadWorkspaceGuidePreference(): Promise<WorkspaceGuidePreference> {
  const stored = await getUserPreference<unknown>(
    WORKSPACE_GUIDE_PREFERENCE_KEY,
  );
  return parseWorkspaceGuidePreference(stored.value);
}

/** Read, merge one workspace's record, and write the map back. */
export async function updateWorkspaceGuideRecord(
  key: string,
  patch: WorkspaceGuideRecord,
): Promise<WorkspaceGuidePreference> {
  const current = await loadWorkspaceGuidePreference();
  const next: WorkspaceGuidePreference = {
    ...current,
    [key]: { ...current[key], ...patch },
  };
  await setUserPreference(WORKSPACE_GUIDE_PREFERENCE_KEY, next);
  return next;
}
