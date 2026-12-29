import type { Page, Route } from "@playwright/test";
import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";
import {
  WORK_MANAGEMENT_PLUGIN,
  workManagementManifest,
} from "../fixtures/work-management";

const workManagementPlugin = WORK_MANAGEMENT_PLUGIN;

async function openWorkspaceNavigation(page: Page) {
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  const mobile = await toggle.isVisible();
  if (mobile) await toggle.click();
  return mobile;
}

async function closeWorkspaceNavigation(page: Page, mobile: boolean) {
  if (mobile) {
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "Workspace navigation" }),
    ).toHaveCount(0);
  }
}

async function fixtureResponse(route: Route, payload: unknown) {
  const origin = route.request().headers().origin;
  if (route.request().method() === "OPTIONS") {
    await route.fulfill({
      status: 204,
      headers: {
        "access-control-allow-origin": origin || "*",
        "access-control-allow-credentials": "true",
        "access-control-allow-methods": "GET,POST,PATCH,OPTIONS",
        "access-control-allow-headers":
          route.request().headers()["access-control-request-headers"] || "*",
      },
    });
    return;
  }
  await route.fulfill({
    status: 200,
    ...(typeof payload === "string"
      ? { body: payload, contentType: "text/html" }
      : { json: payload }),
    headers: {
      "access-control-allow-origin": origin || "*",
      "access-control-allow-credentials": "true",
    },
  });
}

const operation = (
  key: string,
  method: "GET" | "POST" | "PATCH",
  route: string,
  capability: string,
  properties: Record<string, unknown> = {},
  required: string[] = [],
  pathParameters: Record<string, { type: "string"; format: "uuid" }> = {},
) => ({
  key,
  method,
  route,
  capability,
  path_parameters: pathParameters,
  request_schema: {
    type: "object" as const,
    properties,
    required,
    additionalProperties: false as const,
  },
});

test("mounts the Core-declared Electricity route from the bundled React component", async ({
  context,
  page,
  scenario,
}) => {
  await installCanonicalApi(page, { role: "admin", useCase: "residential" });
  const tenant = await seedSession(context);

  await page.route(
    `${vmsConfig.apiOrigin}/workspace/context**`,
    async (route) => {
      await fixtureResponse(route, {
        data: {
          contract_version: "vmscore.context/v2",
          organization_id: "org-harbour",
          organization_use_case: "residential",
          effective_use_case: "residential",
          site_id: "site-harbour",
          site_timezone: "Africa/Lagos",
          place_id: "place-harbour",
          context_scope: "administration",
          modules: ["dashboard", "plugins"],
          module_groups: [],
          active_plugins: ["electricity"],
          management: {
            mode: "local",
            management_required: true,
            is_administrator: true,
            effective_permissions: ["*"],
            selected_site: {
              id: "site-harbour",
              name: "Harbour Court",
              slug: "harbour-court",
              use_case: "residential",
              parent_site_id: null,
            },
            authoritative_site: {
              id: "site-harbour",
              name: "Harbour Court",
              slug: "harbour-court",
              use_case: "residential",
              parent_site_id: null,
            },
          },
        },
      });
    },
  );
  await page.route(`${vmsConfig.apiOrigin}/admin/plugins**`, async (route) => {
    await fixtureResponse(route, {
      data: [
        {
          id: "plugin-electricity",
          name: "electricity",
          version: "0.1.0",
          enabled: true,
          manifest: {
            contributes: {
              routes: [
                {
                  key: "electricity.meters",
                  title: "Electricity meters",
                  path: "/meters",
                  permission: "electricity.read",
                  layout: "admin",
                  exportName: "AdminMetersPage",
                },
              ],
              operations: [],
            },
          },
        },
      ],
    });
  });
  await scenario.step("Open the installed Electricity route", async () => {
    await page.goto(`${tenant}/plugins/electricity/meters`);
    await expect(
      page.getByRole("heading", { name: "Electricity meters" }),
    ).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
  });
});

test("mounts the installed Electricity party page from its bundled React module", async ({
  context,
  page,
  scenario,
}) => {
  await installCanonicalApi(page, { role: "occupant", useCase: "residential" });
  const tenant = await seedSession(context);
  const placeId = "33333333-3333-4333-8333-333333333333";
  const meterId = "11111111-1111-4111-8111-111111111111";
  const partyOperations = [
    operation(
      "electricity.meters.list",
      "GET",
      "meters",
      "electricity.meters.list",
      {
        place_id: { type: "string", format: "uuid" },
        page: { type: "integer", minimum: 1 },
        page_size: { type: "integer", minimum: 1, maximum: 100 },
      },
    ),
    operation(
      "electricity.purchases.list",
      "GET",
      "purchases",
      "electricity.purchases.list",
      {
        place_id: { type: "string", format: "uuid" },
        page: { type: "integer", minimum: 1 },
        page_size: { type: "integer", minimum: 1, maximum: 100 },
      },
    ),
    operation(
      "electricity.purchases.quote",
      "POST",
      "purchase/quote",
      "electricity.purchases.manage",
      {
        meter_id: { type: "string", format: "uuid" },
        amount: { type: "string", minLength: 1, maxLength: 32 },
      },
      ["meter_id", "amount"],
    ),
    {
      ...operation(
        "electricity.purchases.token",
        "POST",
        "purchase/token",
        "electricity.purchases.manage",
        {
          meter_id: { type: "string", format: "uuid" },
          amount: { type: "string", minLength: 1, maxLength: 32 },
          tender: { type: "string", enum: ["wallet", "gateway"] },
        },
        ["meter_id", "amount"],
      ),
      idempotent: true,
    },
    operation(
      "electricity.wallet.summary",
      "GET",
      "wallet",
      "electricity.purchases.list",
    ),
  ];
  await page.route(
    `${vmsConfig.apiOrigin}/workspace/places/${placeId}/**`,
    async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (!path.endsWith("/context")) {
        await route.fallback();
        return;
      }
      await fixtureResponse(route, {
        success: true,
        data: {
          organization_id: "org-harbour",
          place: {
            id: placeId,
            name: "Apartment E1",
            slug: "apartment-e1",
            kind: "unit",
            is_active: true,
            site_id: "site-harbour",
            site_name: "Harbour Court",
            effective_use_case: "residential",
          },
          party: {
            id: "party-harbour",
            display_name: "Resident",
            is_active: true,
          },
          relationships: [
            {
              id: "relationship-harbour",
              organization_id: "org-harbour",
              role: "resident",
              status: "active",
              place: { id: placeId },
              party: { id: "party-harbour" },
            },
          ],
          is_place_admin: false,
          effective_use_case: "residential",
          modules: ["access_control", "billing"],
          maintenance_categories: [],
          site_id: "site-harbour",
          site_timezone: "Africa/Lagos",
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
              plugin_id: "plugin-electricity",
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
                  domains: ["residential", "commercial", "mixed_use"],
                },
              ],
              operations: partyOperations,
            },
          ],
        },
      });
    },
  );
  await page.route(`${vmsConfig.apiOrigin}/electricity/**`, async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    if (url.pathname.endsWith("/electricity/wallet") && method === "GET") {
      await fixtureResponse(route, {
        success: true,
        data: {
          currency: "NGN",
          status: "active",
          available: "5000.00",
          held: "0.00",
          posted: "5000.00",
          available_minor: 500000,
        },
      });
      return;
    }
    if (url.pathname.endsWith("/electricity/meters") && method === "GET") {
      await fixtureResponse(route, {
        success: true,
        data: {
          items: [
            {
              id: meterId,
              meter_number: "04123456789",
              meter_name: "Main meter",
              meter_type: "prepaid",
              disco: "ikeja-electric",
              disco_name: "Ikeja Electric",
              is_active: true,
            },
          ],
          total: 1,
          page: 1,
          page_size: 100,
        },
      });
      return;
    }
    if (url.pathname.endsWith("/electricity/purchases") && method === "GET") {
      await fixtureResponse(route, {
        success: true,
        data: {
          items: [
            {
              id: "purchase-seed",
              meter: { meter_number: "04123456789" },
              amount: 1000,
              currency: "NGN",
              reference: "ELEC-SEED",
              status: "confirmed",
              token: "1234-5678",
              units: "25",
              created_at: "2026-12-18T10:00:00Z",
            },
          ],
          total: 1,
          page: 1,
          page_size: 10,
        },
      });
      return;
    }
    if (url.pathname.endsWith("/electricity/purchase/quote")) {
      await fixtureResponse(route, {
        success: true,
        data: {
          default_tender: "wallet",
          tenders: ["wallet"],
          wallet: {
            currency: "NGN",
            available: "5000.00",
            available_minor: 500000,
          },
        },
      });
      return;
    }
    if (url.pathname.endsWith("/electricity/purchase/token")) {
      await fixtureResponse(route, {
        success: true,
        data: {
          purchase_id: "purchase-e2e",
          reference: "ELEC-E2E",
          tender: "wallet",
          status: "confirmed",
          amount: 1000,
          currency: "NGN",
          token: "5555-6666",
        },
      });
      return;
    }
    await route.fallback();
  });

  await scenario.step("Open the Electricity workspace section", async () => {
    await page.goto(`${tenant}/workspace/${placeId}/electricity`);
    await expect(
      page.getByRole("heading", { name: "Electricity" }),
    ).toBeVisible();
    await expect(page.getByText("04123456789").first()).toBeVisible();
    await expect(page.getByText(/5,000\.00/).first()).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
  });

  await scenario.step(
    "Buy a token from the bundled Electricity page",
    async () => {
      await page.getByRole("button", { name: "Buy token" }).first().click();
      const dialog = page.getByRole("dialog", {
        name: "Buy electricity token",
      });
      await expect(dialog).toBeVisible();
      await dialog.getByRole("button", { name: "Buy token" }).click();
      await expect(page.getByText("Token purchased")).toBeVisible();
      await expect(page.getByText("5555-6666")).toBeVisible();
    },
  );
});

test("mounts the installed Camera settings page from its bundled React module", async ({
  context,
  page,
  scenario,
}) => {
  await installCanonicalApi(page, { role: "admin", useCase: "residential" });
  const tenant = await seedSession(context);
  await page.route(
    `${vmsConfig.apiOrigin}/workspace/context**`,
    async (route) => {
      await fixtureResponse(route, {
        data: {
          contract_version: "vmscore.context/v2",
          organization_id: "org-harbour",
          organization_use_case: "residential",
          effective_use_case: "residential",
          site_id: "site-harbour",
          site_timezone: "Africa/Lagos",
          place_id: "place-harbour",
          context_scope: "administration",
          modules: ["dashboard", "plugins"],
          module_groups: [],
          active_plugins: ["camera"],
          management: {
            mode: "local",
            management_required: true,
            is_administrator: true,
            effective_permissions: ["*"],
            selected_site: {
              id: "site-harbour",
              name: "Harbour Court",
              slug: "harbour-court",
              use_case: "residential",
              parent_site_id: null,
            },
            authoritative_site: {
              id: "site-harbour",
              name: "Harbour Court",
              slug: "harbour-court",
              use_case: "residential",
              parent_site_id: null,
            },
          },
        },
      });
    },
  );
  await page.route(`${vmsConfig.apiOrigin}/admin/plugins**`, async (route) => {
    await fixtureResponse(route, {
      data: [
        {
          id: "plugin-camera",
          name: "camera",
          version: "0.1.1",
          enabled: true,
          manifest: {
            contributes: {
              routes: [
                {
                  key: "camera.settings",
                  title: "Camera settings",
                  path: "/admin/settings",
                  permission: "camera.cameras.manage",
                  layout: "admin",
                  exportName: "CameraSettingsPage",
                },
              ],
              operations: [
                {
                  key: "camera.settings.get",
                  method: "GET",
                  route: "settings",
                  capability: "camera.cameras.manage",
                  path_parameters: {},
                  request_schema: {
                    type: "object",
                    properties: {},
                    required: [],
                    additionalProperties: false,
                  },
                },
                {
                  key: "camera.settings.update",
                  method: "PUT",
                  route: "settings",
                  capability: "camera.cameras.manage",
                  path_parameters: {},
                  request_schema: {
                    type: "object",
                    properties: {
                      record_on_scan: { type: "boolean" },
                      default_stream_fps: { type: "number" },
                      stream_quality: { type: "string" },
                      max_concurrent_streams: { type: "number" },
                      stream_timeout: { type: "number" },
                      auto_screenshot_enabled: { type: "boolean" },
                      screenshot_interval: { type: "number" },
                      screenshot_retention_days: { type: "number" },
                      screenshot_directory: { type: "string" },
                      auto_record_on_motion: { type: "boolean" },
                      auto_record_on_scan: { type: "boolean" },
                      recording_retention_days: { type: "number" },
                      allow_private_camera_networks: { type: "boolean" },
                      connection_test_timeout_seconds: { type: "number" },
                    },
                    required: [],
                    additionalProperties: false,
                  },
                },
              ],
            },
          },
        },
      ],
    });
  });
  await page.route(
    `${vmsConfig.apiOrigin}/camera/settings**`,
    async (route) => {
      await fixtureResponse(route, {
        record_on_scan: false,
        default_stream_fps: 25,
        stream_quality: "high",
        max_concurrent_streams: 10,
        stream_timeout: 5000,
        auto_screenshot_enabled: true,
        screenshot_interval: 30,
        screenshot_retention_days: 90,
        screenshot_directory: "storage/camera_screenshots",
        auto_record_on_motion: false,
        auto_record_on_scan: false,
        recording_retention_days: 30,
        allow_private_camera_networks: true,
        connection_test_timeout_seconds: 10,
      });
    },
  );
  await scenario.step("Open the Camera settings page", async () => {
    await page.goto(`${tenant}/plugins/camera/admin/settings`);
    await expect(
      page.getByRole("heading", { name: "Camera settings", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("Allow private camera networks")).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
  });
});

test("mounts installed plugin routes under plugin sections and root menus", async ({
  context,
  page,
  scenario,
}) => {
  await installCanonicalApi(page, { role: "admin", useCase: "residential" });
  const tenant = await seedSession(context);

  await page.route(
    `${vmsConfig.apiOrigin}/workspace/context**`,
    async (route) => {
      await fixtureResponse(route, {
        data: {
          contract_version: "vmscore.context/v2",
          organization_id: "org-harbour",
          organization_use_case: "residential",
          effective_use_case: "residential",
          site_id: "site-harbour",
          site_timezone: "Africa/Lagos",
          place_id: "place-harbour",
          context_scope: "administration",
          modules: ["dashboard", "plugins"],
          module_groups: [],
          active_plugins: [workManagementPlugin],
          management: {
            mode: "local",
            management_required: true,
            is_administrator: true,
            effective_permissions: ["*"],
            roles: [
              {
                id: "role-admin",
                name: "Site Admin",
                code: "site_admin",
                permissions: ["*"],
              },
            ],
            selected_site: {
              id: "site-harbour",
              name: "Harbour Court",
              slug: "harbour-court",
              use_case: "residential",
              parent_site_id: null,
            },
            authoritative_site: {
              id: "site-harbour",
              name: "Harbour Court",
              slug: "harbour-court",
              use_case: "residential",
              parent_site_id: null,
            },
          },
        },
      });
    },
  );
  await page.route(`${vmsConfig.apiOrigin}/admin/plugins**`, async (route) => {
    await fixtureResponse(route, {
      data: [
        {
          id: "plugin-enfold",
          name: workManagementPlugin,
          version: "0.9.0",
          enabled: true,
          manifest: workManagementManifest(),
        },
      ],
    });
  });
  await page.route(
    `${vmsConfig.apiOrigin}/${workManagementPlugin}/**`,
    async (route) => {
      await fixtureResponse(route, []);
    },
  );

  await scenario.step(
    "Open the plugin route and verify the sidebar submenu state",
    async () => {
      await page.goto(`${tenant}/plugins/${workManagementPlugin}/work-orders`);
      const mobile = await openWorkspaceNavigation(page);
      const pluginNavigation = page.locator(
        `[data-plugin-navigation="${workManagementPlugin}"]`,
      );
      await expect(
        pluginNavigation.getByText("Work Management", { exact: true }),
      ).toBeVisible();
      const operationsMenu = pluginNavigation.getByRole("button", {
        name: "Operations",
      });
      await expect(operationsMenu).toBeVisible();
      await expect(operationsMenu).toHaveAttribute("aria-expanded", "true");
      const routeLink = pluginNavigation.getByRole("link", {
        name: "Work orders",
        exact: true,
      });
      await expect(routeLink).toHaveAttribute(
        "href",
        new RegExp(`/plugins/${workManagementPlugin}/work-orders/?(?:\\?|$)`),
      );
      await expect(routeLink).toHaveAttribute("aria-current", "page");
      await page.mouse.move(900, 12);
      await page.waitForTimeout(450);
      await expect(
        pluginNavigation.getByRole("link", {
          name: "Work order detail",
          exact: true,
        }),
      ).toHaveCount(0);
      await closeWorkspaceNavigation(page, mobile);
      await expect(
        page.getByRole("heading", { name: "Work orders", level: 1 }),
      ).toBeVisible();
    },
  );

  await scenario.step(
    "Navigate to the plugin route from the dashboard sidebar",
    async () => {
      await page.goto(`${tenant}/admin`);
      await openWorkspaceNavigation(page);
      const pluginNavigation = page.locator(
        `[data-plugin-navigation="${workManagementPlugin}"]`,
      );
      const operationsMenu = pluginNavigation.getByRole("button", {
        name: "Operations",
      });
      await expect(operationsMenu).toBeVisible();
      if ((await operationsMenu.getAttribute("aria-expanded")) !== "true") {
        await operationsMenu.click();
      }
      const routeLink = pluginNavigation.getByRole("link", {
        name: "Work orders",
        exact: true,
      });
      await routeLink.click();
      await expect(page).toHaveURL(
        new RegExp(`/plugins/${workManagementPlugin}/work-orders/?(?:\\?|$)`),
      );
      await expect(
        page.getByRole("heading", { name: "Work orders", level: 1 }),
      ).toBeVisible();
    },
  );
});
