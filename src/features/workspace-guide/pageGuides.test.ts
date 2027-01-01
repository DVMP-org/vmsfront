import { describe, expect, it } from "vitest";

import { PAGE_GUIDES, guidePathname, pageGuideForPath } from "./pageGuides";

describe("page guides", () => {
  it("gives every guide unique ids and complete steps", () => {
    const ids = new Set<string>();
    const paths = new Set<string>();
    for (const guide of PAGE_GUIDES) {
      expect(ids.has(guide.id)).toBe(false);
      ids.add(guide.id);
      expect(guide.steps.length).toBeGreaterThan(0);
      for (const path of guide.paths) {
        expect(paths.has(path)).toBe(false);
        paths.add(path);
      }
      for (const step of guide.steps) {
        expect(step.key.trim()).not.toBe("");
        expect(step.title.trim()).not.toBe("");
        expect(step.description.trim()).not.toBe("");
        expect(step.target.trim()).not.toBe("");
      }
    }
  });

  it("resolves module pages with query strings and trailing slashes", () => {
    expect(guidePathname("/admin/places/?site_id=site-1")).toBe(
      "/admin/places",
    );
    expect(guidePathname("https://vms.local/admin/charges?x=1")).toBe(
      "/admin/charges",
    );
    expect(pageGuideForPath("/admin/places?site_id=site-1")?.id).toBe(
      "properties",
    );
    expect(pageGuideForPath("/admin/residential/units/")?.module).toBe(
      "properties",
    );
    expect(pageGuideForPath("/admin/charges")?.id).toBe("billing");
    expect(pageGuideForPath("/admin/people")?.module).toBe("people");
  });

  it("returns null for pages without a guide", () => {
    expect(pageGuideForPath("/admin")).toBeNull();
    expect(pageGuideForPath("/admin/unknown")).toBeNull();
    expect(pageGuideForPath(null)).toBeNull();
    expect(pageGuideForPath("")).toBeNull();
  });
});
