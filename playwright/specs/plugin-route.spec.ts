import type { Route } from "@playwright/test";
import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

const pluginSlug = "electricity";
const routeKey = "electricity.meters";

async function fixtureResponse(route: Route, payload: unknown) {
  const origin = route.request().headers().origin;
  if (route.request().method() === "OPTIONS") {
    await route.fulfill({ status: 204, headers: {
      "access-control-allow-origin": origin || "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-methods": "GET,OPTIONS",
      "access-control-allow-headers": route.request().headers()["access-control-request-headers"] || "*",
    } });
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

test("mounts a Core-declared plugin route from the bundled React component", async ({
  context,
  page,
  scenario,
}) => {
  await installCanonicalApi(page, { role: "admin", useCase: "residential" });
  const tenant = await seedSession(context);

  await page.route(`${vmsConfig.apiOrigin}/workspace/context**`, async (route) => {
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
        management: {
          mode: "local",
          management_required: true,
          is_administrator: true,
          effective_permissions: ["*"],
          selected_site: { id: "site-harbour", name: "Harbour Court", slug: "harbour-court", use_case: "residential", parent_site_id: null },
          authoritative_site: { id: "site-harbour", name: "Harbour Court", slug: "harbour-court", use_case: "residential", parent_site_id: null },
        },
      active_plugins: [pluginSlug],
      },
    });
  });
  await page.route(`${vmsConfig.apiOrigin}/admin/plugins**`, async (route) => {
    await fixtureResponse(route, { data: [{
      id: "plugin-enfold",
      name: pluginSlug,
      version: "0.1.0",
      enabled: true,
      manifest: {
        contributes: {
          routes: [{
            key: routeKey,
            title: "Electricity meters",
            path: "/meters",
            permission: "electricity.read",
            layout: "admin",
            exportName: "AdminMetersPage",
          }],
          operations: [],
        },
      },
    }] });
  });
  await scenario.step("Open the installed plugin route", async () => {
    await page.goto(`${tenant}/plugins/${pluginSlug}/meters`);
    await expect(page.getByRole("heading", { name: "Electricity meters" })).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
  });
});
