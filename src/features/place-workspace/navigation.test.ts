import { describe, expect, it } from "vitest";
import { domainExperiences } from "@/config/domains";
import type { PlaceContext } from "./api";
import {
  isWorkspaceNavigationActive,
  placeWorkspaceNavigation,
  workspaceSectionAllowed,
} from "./navigation";
const context = {
  place: { id: "unit" },
  effective_use_case: "residential",
  site_timezone: "Africa/Lagos",
  modules: [
    "access_control",
    "people",
    "billing",
    "communication",
    "maintenance",
  ],
  is_place_admin: false,
} as PlaceContext;
describe("Place workspace navigation", () => {
  it("keeps the owning section selected on nested routes without matching siblings", () => {
    expect(
      isWorkspaceNavigationActive(
        "/workspace/unit/forums/topic/meeting-notes/",
        "/workspace/unit/forums",
      ),
    ).toBe(true);
    expect(
      isWorkspaceNavigationActive(
        "/workspace/unit/forums/topic/meeting-notes/",
        "/workspace/unit",
      ),
    ).toBe(false);
    expect(
      isWorkspaceNavigationActive(
        "/workspace/unit/movements/visitor-123",
        "/workspace/unit/movements",
      ),
    ).toBe(true);
    expect(
      isWorkspaceNavigationActive(
        "/workspace/unit/movements-archive",
        "/workspace/unit/movements",
      ),
    ).toBe(false);
  });
  it("provides distinct sidebar and dashboard arrays for every domain", () => {
    for (const definition of Object.values(domainExperiences)) {
      expect(definition.workspace_navigation.length).toBeGreaterThan(0);
      expect(definition.workspace_dashboard.length).toBeGreaterThan(0);
      for (const item of definition.workspace_navigation.flatMap(
        (group) => group.items,
      ))
        expect(item.href).toMatch(/^\/workspace\/\{placeId\}/);
    }
  });
  it("hides unavailable modules and settings from ordinary residents", () => {
    const restricted = { ...context, modules: ["access_control"] };
    const hrefs = placeWorkspaceNavigation(restricted).flatMap((group) =>
      group.items.map((item) => item.href),
    );
    expect(hrefs).toContain("/workspace/unit/invitations");
    expect(hrefs).toContain("/workspace/unit/profile");
    expect(hrefs).not.toContain("/workspace/unit/charges");
    expect(hrefs).not.toContain("/workspace/unit/settings");
    expect(workspaceSectionAllowed(restricted, "settings")).toBe(false);
    expect(workspaceSectionAllowed(restricted, "unknown")).toBe(false);
  });
  it("shows settings only for a Place administrator", () => {
    expect(
      workspaceSectionAllowed({ ...context, is_place_admin: true }, "settings"),
    ).toBe(true);
    expect(workspaceSectionAllowed(context, "settings")).toBe(false);
  });
});

it("exposes the Site forum in every use case only when its module is enabled", () => {
  for (const domain of [
    "residential",
    "commercial",
    "hospitality",
    "mixed_use",
  ] as const) {
    const enabled = {
      ...context,
      effective_use_case: domain,
      modules: ["forum"],
    };
    expect(workspaceSectionAllowed(enabled, "forums")).toBe(true);
    expect(workspaceSectionAllowed({ ...enabled, modules: [] }, "forums")).toBe(
      false,
    );
  }
});
