import { beforeEach, describe, expect, it, vi } from "vitest";

const preferences = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
}));

vi.mock("@/features/user-preferences/api", () => ({
  getUserPreference: preferences.get,
  setUserPreference: preferences.set,
}));

import {
  WORKSPACE_GUIDE_PREFERENCE_KEY,
  loadWorkspaceGuidePreference,
  parseWorkspaceGuidePreference,
  shouldAutoOpenGuide,
  updateWorkspaceGuideRecord,
  workspaceGuideKey,
  workspaceModuleGuideKey,
} from "./state";

function stored(value: unknown) {
  preferences.get.mockResolvedValue({
    key: WORKSPACE_GUIDE_PREFERENCE_KEY,
    exists: value !== null,
    value,
  });
}

describe("workspace guide state", () => {
  beforeEach(() => {
    preferences.get.mockReset();
    preferences.set.mockReset();
  });

  it("keys records by workspace kind and identity", () => {
    expect(workspaceGuideKey("site", "site-1")).toBe("site:site-1");
    expect(workspaceGuideKey("organization", "harbour-group")).toBe(
      "organization:harbour-group",
    );
  });

  it("keeps only well-formed records from stored JSON", () => {
    expect(parseWorkspaceGuidePreference(null)).toEqual({});
    expect(parseWorkspaceGuidePreference("junk")).toEqual({});
    expect(
      parseWorkspaceGuidePreference({
        "site:site-1": {
          dismissedAt: "2027-01-01T10:00:00Z",
          lastStep: 2,
          extra: "ignored",
        },
        "site:site-2": { completedAt: 42, lastStep: -1 },
        "site:site-3": "not a record",
      }),
    ).toEqual({
      "site:site-1": { dismissedAt: "2027-01-01T10:00:00Z", lastStep: 2 },
      "site:site-2": {},
    });
  });

  it("keys page guide records by Site and guide without affecting wizard auto-open", () => {
    expect(workspaceModuleGuideKey("site-1", "properties")).toBe(
      "site:site-1:module:properties",
    );
    const preference = parseWorkspaceGuidePreference({
      "site:site-1": {
        tourDismissedAt: "2027-01-01T10:00:00Z",
        tourStep: 3,
      },
      "site:site-1:module:properties": {
        dismissedAt: "2027-01-01T10:00:00Z",
        lastStep: 2,
      },
    });

    expect(preference).toEqual({
      "site:site-1": {},
      "site:site-1:module:properties": {
        dismissedAt: "2027-01-01T10:00:00Z",
        lastStep: 2,
      },
    });
    expect(shouldAutoOpenGuide(preference, "site:site-1")).toBe(true);
    expect(shouldAutoOpenGuide(preference, "site:site-1:module:properties")).toBe(
      false,
    );
  });

  it("opens automatically until this user finishes or dismisses the guide", () => {
    const preference = parseWorkspaceGuidePreference({
      "site:closed": { dismissedAt: "2027-01-01T10:00:00Z" },
      "site:finished": { completedAt: "2027-01-01T10:00:00Z" },
      "site:in-progress": { lastStep: 1 },
    });

    expect(shouldAutoOpenGuide(preference, "site:new")).toBe(true);
    expect(shouldAutoOpenGuide(preference, "site:in-progress")).toBe(true);
    expect(shouldAutoOpenGuide(preference, "site:closed")).toBe(false);
    expect(shouldAutoOpenGuide(preference, "site:finished")).toBe(false);
  });

  it("loads the preference under one account-level key", async () => {
    stored({ "site:site-1": { lastStep: 1 } });

    await expect(loadWorkspaceGuidePreference()).resolves.toEqual({
      "site:site-1": { lastStep: 1 },
    });
    expect(preferences.get).toHaveBeenCalledWith(
      WORKSPACE_GUIDE_PREFERENCE_KEY,
    );

    stored(null);
    await expect(loadWorkspaceGuidePreference()).resolves.toEqual({});
  });

  it("merges one workspace record without touching other workspaces", async () => {
    stored({
      "site:site-1": { lastStep: 1 },
      "organization:harbour-group": { completedAt: "2027-01-01T09:00:00Z" },
    });
    preferences.set.mockImplementation(async (_key, value) => ({
      key: WORKSPACE_GUIDE_PREFERENCE_KEY,
      exists: true,
      value,
    }));

    const next = await updateWorkspaceGuideRecord("site:site-1", {
      dismissedAt: "2027-01-01T10:00:00Z",
      lastStep: 2,
    });

    const expected = {
      "site:site-1": {
        lastStep: 2,
        dismissedAt: "2027-01-01T10:00:00Z",
      },
      "organization:harbour-group": { completedAt: "2027-01-01T09:00:00Z" },
    };
    expect(next).toEqual(expected);
    expect(preferences.set).toHaveBeenCalledWith(
      WORKSPACE_GUIDE_PREFERENCE_KEY,
      expected,
    );
  });
});
