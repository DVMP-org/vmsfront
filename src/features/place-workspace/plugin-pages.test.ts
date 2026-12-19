import { describe, expect, it, vi } from "vitest";

import type { PlaceContext } from "./api";
import { resolvePartyPluginPage } from "./plugin-pages";

const generated = vi.hoisted(() => ({
  PartyPage: () => null,
}));

vi.mock("@/plugins/generated/plugin-registry.generated", () => ({
  GENERATED_PLUGINS: [
    {
      manifest: {
        name: "electricity",
        title: "Electricity",
        version: "0.1.1",
        frontend: { basePath: "/electricity" },
      },
      contributions: {
        routes: { "electricity.party": generated.PartyPage },
      },
    },
  ],
}));

function context(overrides: Partial<PlaceContext> = {}): PlaceContext {
  return {
    place: { id: "unit-1" },
    relationships: [{ organization_id: "org-1" }],
    site_id: "site-1",
    effective_use_case: "residential",
    organization_id: "org-1",
    active_plugins: ["electricity"],
    plugin_navigation: [
      {
        plugin: "electricity",
        key: "electricity.party",
        label: "Electricity",
        route: "/electricity",
        permission: "electricity.purchases.list",
      },
    ],
    plugin_pages: [
      {
        plugin: "electricity",
        plugin_id: "plugin-1",
        version: "0.1.1",
        prefix: "/electricity",
        routes: [
          {
            key: "electricity.party",
            title: "Electricity",
            path: "/electricity",
            permission: "electricity.purchases.list",
            layout: "workspace",
            exportName: "ElectricityPartyPage",
            domains: ["residential"],
          },
        ],
        operations: [
          {
            key: "electricity.meters.list",
            method: "GET",
            route: "meters",
            capability: "electricity.meters.list",
            path_parameters: {},
            request_schema: {
              type: "object",
              properties: {},
              required: [],
              additionalProperties: false,
            },
          },
        ],
      },
    ],
    ...overrides,
  } as unknown as PlaceContext;
}

describe("party plugin pages", () => {
  it("mounts the bundled component for the declared navigation route", () => {
    const page = resolvePartyPluginPage(context(), "electricity");
    expect(page?.Component).toBe(generated.PartyPage);
    expect(page?.pluginId).toBe("plugin-1");
    expect(page?.pluginVersion).toBe("0.1.1");
    expect(page?.pluginPrefix).toBe("/electricity");
    expect(page?.routeKey).toBe("electricity.party");
    expect(page?.permissions).toEqual(["electricity.meters.list"]);
    expect(page?.scope).toEqual({
      organizationId: "org-1",
      siteId: "site-1",
      placeId: "unit-1",
      domain: "residential",
    });
  });

  it("requires a matching workspace route from the server projection", () => {
    expect(
      resolvePartyPluginPage(context({ plugin_pages: [] }), "electricity"),
    ).toBeNull();
    expect(
      resolvePartyPluginPage(
        context({
          plugin_pages: [
            {
              plugin: "electricity",
              routes: [
                {
                  key: "electricity.other",
                  title: "Other",
                  path: "/other",
                  permission: "electricity.purchases.list",
                  layout: "workspace",
                  exportName: "OtherPage",
                },
              ],
              operations: [],
            },
          ],
        }),
        "electricity",
      ),
    ).toBeNull();
    expect(resolvePartyPluginPage(context(), "wallet")).toBeNull();
  });

  it("does not fall back when the generated bundle lacks the route", () => {
    expect(
      resolvePartyPluginPage(
        context({
          active_plugins: ["camera"],
          plugin_navigation: [
            {
              plugin: "camera",
              key: "camera.party",
              label: "Camera",
              route: "/camera",
              permission: "camera.cameras.list",
            },
          ],
          plugin_pages: [
            {
              plugin: "camera",
              routes: [
                {
                  key: "camera.party",
                  title: "Camera",
                  path: "/camera",
                  permission: "camera.cameras.list",
                  layout: "workspace",
                  exportName: "CameraPartyPage",
                },
              ],
              operations: [],
            },
          ],
        }),
        "camera",
      ),
    ).toBeNull();
  });
});
