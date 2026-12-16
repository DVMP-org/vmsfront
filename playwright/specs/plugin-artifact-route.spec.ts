import { createHash } from "node:crypto";
import type { Route } from "@playwright/test";
import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

const pluginSlug = "enfold-work-management";
const routeKey = `${pluginSlug}.work_order.detail`;
const orderId = "order-e2e-42";
const artifactHtml = `<!doctype html><html><head></head><body><div id="plugin-root"></div><script type="module">window.addEventListener("message",(event)=>{const message=event.data;if(event.source!==window.parent||message?.type!=="vms-plugin-ui:connect"||!event.ports[0])return;document.querySelector("#plugin-root").textContent=message.contribution.key+" "+message.params.orderId+" "+message.context.domain;});</script></body></html>`;
const sha256 = createHash("sha256").update(artifactHtml).digest("hex");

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

test("mounts a declared plugin route from the verified artifact and passes decoded route params", async ({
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
        prefix: `/${pluginSlug}`,
        contributes: {
          routes: [{
            key: routeKey,
            title: "Work order detail",
            path: "/work-orders/:orderId",
            permission: `${pluginSlug}.work_orders.view`,
            layout: "admin",
            exportName: "WorkOrderDetailPage",
            artifact: { id: routeKey, version: "0.1.0", path: "ignored/source/path.html", sha256 },
          }],
          operations: [],
        },
      },
    }] });
  });
  let artifactRequests = 0;
  await page.route(`${vmsConfig.apiOrigin}/sites/site-harbour/plugins/${pluginSlug}/artifacts/${encodeURIComponent(routeKey)}/versions/0.1.0`, async (route) => {
    if (route.request().method() === "GET") artifactRequests += 1;
    await fixtureResponse(route, artifactHtml);
  });

  await scenario.step("Open the installed plugin route", async () => {
    await page.goto(`${tenant}/plugins/${pluginSlug}/work-orders/${encodeURIComponent(orderId)}`);
    const pluginFrame = page.frameLocator('iframe[title="Work order detail"]');
    await expect.poll(() => artifactRequests).toBeGreaterThanOrEqual(1);
    await expect(pluginFrame.getByText(`${routeKey} ${orderId} residential`)).toBeVisible();
  });
});
