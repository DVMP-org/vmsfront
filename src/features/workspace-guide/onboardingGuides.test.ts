import { describe, expect, it } from "vitest";

import {
  ORGANIZATION_ONBOARDING_GUIDES,
  onboardingGuideForPath,
} from "./onboardingGuides";

describe("organization onboarding guides", () => {
  it("covers each onboarding page with unique ids, paths and complete steps", () => {
    const ids = new Set<string>();
    const paths = new Set<string>();
    for (const guide of ORGANIZATION_ONBOARDING_GUIDES) {
      expect(ids.has(guide.id)).toBe(false);
      ids.add(guide.id);
      expect(guide.steps.length).toBeGreaterThan(0);
      for (const path of guide.paths) {
        expect(paths.has(path)).toBe(false);
        paths.add(path);
      }
      for (const step of guide.steps) {
        expect(step.title.trim()).not.toBe("");
        expect(step.description.trim()).not.toBe("");
        expect(step.target.trim()).not.toBe("");
      }
    }
    expect([...ids]).toEqual(["organization", "plan", "first-site"]);
  });

  it("resolves onboarding pages with query strings and trailing slashes", () => {
    expect(onboardingGuideForPath("/organizations/create/")?.id).toBe(
      "organization",
    );
    expect(onboardingGuideForPath("/plans?setup=first-site")?.id).toBe("plan");
    expect(onboardingGuideForPath("/setup/first-site/")?.id).toBe("first-site");
    expect(
      onboardingGuideForPath("/setup/first-site")?.steps.map((step) => step.key),
    ).toEqual([
      "progress",
      "identity",
      "operating-type",
      "administrator",
      "create",
    ]);
  });

  it("returns null for pages outside organization onboarding", () => {
    expect(onboardingGuideForPath("/organization")).toBeNull();
    expect(onboardingGuideForPath("/admin/places")).toBeNull();
    expect(onboardingGuideForPath(null)).toBeNull();
  });
});
