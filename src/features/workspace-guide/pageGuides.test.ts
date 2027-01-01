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

  it("activates the create control and then guides the opened form and save step", () => {
    for (const guide of PAGE_GUIDES) {
      const index = guide.steps.findIndex((step) => step.key === "create");
      if (index < 0) continue;
      const create = guide.steps[index];
      expect(create.activate).toBe(create.target);
      expect(guide.steps[index + 1]).toMatchObject({
        key: "form",
        target: "overlay:form",
      });
      expect(guide.steps[index + 2]).toMatchObject({
        key: "submit",
        target: "overlay:submit",
        activate: "overlay:close",
      });
    }
  });

  it("adapts copy to the domain and drops guides for disabled modules", () => {
    const residential = pageGuideForPath("/admin/places", {
      useCase: "residential",
      modules: ["properties"],
    });
    expect(residential?.title).toBe("Residencies & units");
    expect(residential?.steps.find((step) => step.key === "create")?.title).toBe(
      "Add a residence or unit",
    );

    const hospitality = pageGuideForPath("/admin/hospitality/rooms", {
      useCase: "hospitality",
      modules: ["properties", "reservations"],
    });
    expect(hospitality?.title).toBe("Rooms");
    expect(
      hospitality?.steps.find((step) => step.key === "form")?.title,
    ).toBe("Enter the room details");
    expect(
      pageGuideForPath("/admin/hospitality/room-categories", {
        useCase: "hospitality",
        modules: ["properties"],
      })?.id,
    ).toBe("room_categories");

    expect(
      pageGuideForPath("/admin/places", {
        useCase: "residential",
        modules: ["people"],
      }),
    ).toBeNull();
    expect(
      pageGuideForPath("/admin/residential/announcements", {
        useCase: "commercial",
        modules: ["communication"],
      }),
    ).toBeNull();
    expect(
      pageGuideForPath("/admin/commercial/access", {
        useCase: "residential",
        modules: ["access_control"],
      }),
    ).toBeNull();
  });

  it("gives the lease register a full interactive guide in every domain", () => {
    const cases = [
      ["residential", "/admin/residential/leases"],
      ["commercial", "/admin/leases"],
      ["mixed_use", "/admin/leases"],
    ] as const;
    for (const [useCase, path] of cases) {
      const leaseGuide = pageGuideForPath(path, {
        useCase,
        modules: ["leases"],
      });
      expect(leaseGuide?.id).toBe("leases");
      expect(leaseGuide?.steps.map((step) => step.key)).toEqual([
        "overview",
        "create",
        "form",
        "submit",
        "manage",
      ]);
      expect(
        leaseGuide?.steps.find((step) => step.key === "create")?.activate,
      ).toBe("page:primary-action");
    }
  });
});
