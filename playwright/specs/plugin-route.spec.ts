import type { Route } from "@playwright/test";
import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

const enfoldPlugin = "enfold-work-management";
const orderId = "11223344-5566-4788-99aa-bbccddeeff00";
const taskId = "22334455-6677-4889-aabb-ccddeeff0011";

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

const workOrderOperations = [
  operation(
    `${enfoldPlugin}.work_orders.list`,
    "GET",
    "work-orders",
    `${enfoldPlugin}.work_orders.view`,
  ),
  operation(
    `${enfoldPlugin}.work_orders.my_work`,
    "GET",
    "work-orders/my-work",
    `${enfoldPlugin}.work_orders.view`,
  ),
  operation(
    `${enfoldPlugin}.work_orders.get`,
    "GET",
    "work-orders/{order_id}",
    `${enfoldPlugin}.work_orders.view`,
    {},
    [],
    { order_id: { type: "string", format: "uuid" } },
  ),
  operation(
    `${enfoldPlugin}.work_orders.update_status`,
    "PATCH",
    "work-orders/{order_id}",
    `${enfoldPlugin}.work_orders.manage`,
    { status: { type: "string", enum: ["open", "assigned", "in_progress", "on_hold", "completed", "changes_requested", "cancelled"] } },
    ["status"],
    { order_id: { type: "string", format: "uuid" } },
  ),
  operation(
    `${enfoldPlugin}.work_orders.create`,
    "POST",
    "work-orders",
    `${enfoldPlugin}.work_orders.manage`,
    {
      title: { type: "string", minLength: 1, maxLength: 180 },
      description: { type: "string" },
      place_id: { type: "string", format: "uuid" },
      priority: { type: "string", enum: ["low", "normal", "high", "urgent"] },
      due_at: { type: "string", format: "date-time" },
    },
    ["title"],
  ),
  operation(
    `${enfoldPlugin}.work_orders.tasks.create`,
    "POST",
    "work-orders/{order_id}/tasks",
    `${enfoldPlugin}.work_orders.manage`,
    {
      title: { type: "string", minLength: 1, maxLength: 180 },
      estimated_hours: { type: "number", minimum: 0 },
    },
    ["title"],
    { order_id: { type: "string", format: "uuid" } },
  ),
  operation(
    `${enfoldPlugin}.work_orders.tasks.update_status`,
    "PATCH",
    "work-orders/{order_id}/tasks/{task_id}",
    `${enfoldPlugin}.work_orders.manage`,
    { status: { type: "string", enum: ["open", "assigned", "in_progress", "on_hold", "completed", "changes_requested", "cancelled"] } },
    ["status"],
    { order_id: { type: "string", format: "uuid" }, task_id: { type: "string", format: "uuid" } },
  ),
];

function workOrderManifest() {
  return {
    prefix: `/${enfoldPlugin}`,
    contributes: {
      routes: [
        {
          key: `${enfoldPlugin}.work-orders`,
          title: "Work orders",
          path: "/work-orders",
          permission: `${enfoldPlugin}.work_orders.view`,
          layout: "admin",
          exportName: "WorkOrdersPage",
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
        {
          key: `${enfoldPlugin}.work-order-detail`,
          title: "Work order detail",
          path: "/work-orders/:orderId",
          permission: `${enfoldPlugin}.work_orders.view`,
          layout: "admin",
          exportName: "WorkOrderDetailPage",
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
      ],
      widgets: [
        {
          key: `${enfoldPlugin}.my_work`,
          title: "My work",
          slot: "site.dashboard.after_metrics",
          permission: `${enfoldPlugin}.work_orders.view`,
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
        {
          key: `${enfoldPlugin}.attention`,
          title: "Work order attention",
          slot: "site.dashboard.after_insights",
          permission: `${enfoldPlugin}.work_orders.view`,
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
        {
          key: `${enfoldPlugin}.work_order_pulse`,
          title: "Work order pulse",
          slot: "site.dashboard.after_metrics",
          permission: `${enfoldPlugin}.work_orders.view`,
          exportName: "WorkOrderSummaryWidget",
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
      ],
      operations: workOrderOperations,
    },
  };
}

test("mounts the installed Work Management pages and dashboard widgets with Site data", async ({
  context,
  page,
  scenario,
}) => {
  await installCanonicalApi(page, { role: "admin", useCase: "residential" });
  const tenant = await seedSession(context);
  const orders = [
    {
      id: orderId,
      reference: "WO-2026-0042",
      title: "Repair lobby lift",
      description: "Lift B stops between floors.",
      status: "in_progress",
      priority: "high",
      place_name: "Harbour Court · Lobby",
      assignee_name: "Amina Okafor",
      tasks: [
        {
          id: taskId,
          title: "Inspect lift controller",
          status: "in_progress",
          assignee_name: "Chidi Nwosu",
        },
      ],
      assignments: [],
      events: [],
    },
  ];
  const createdRequests: Array<{ url: string; body: unknown }> = [];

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
          active_plugins: [enfoldPlugin],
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
          name: enfoldPlugin,
          version: "0.1.0",
          enabled: true,
          manifest: workOrderManifest(),
        },
      ],
    });
  });
  await page.route(
    `${vmsConfig.apiOrigin}/${enfoldPlugin}/**`,
    async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() === "GET" && path.endsWith("/work-orders/my-work")) {
        await fixtureResponse(route, orders.filter((order) => order.assignee_name));
        return;
      }
      if (request.method() === "GET" && path.endsWith(`/work-orders/${orderId}`)) {
        await fixtureResponse(route, orders.find((order) => order.id === orderId));
        return;
      }
      if (request.method() === "GET" && path.endsWith("/work-orders")) {
        await fixtureResponse(
          route,
          orders.map((order) => ({
            ...order,
            tasks: order.tasks?.map((task) => ({ ...task })) ?? [],
          })),
        );
        return;
      }
      const body = (request.postDataJSON() ?? {}) as Record<string, unknown>;
      createdRequests.push({ url: path, body });
      if (request.method() === "POST" && path.endsWith("/work-orders")) {
        orders.unshift({
          id: "33445566-7788-499a-aabb-ccddeeff0022",
          reference: "WO-2026-0043",
          title: String(body.title),
          status: "open",
          priority: String(body.priority ?? "normal"),
          tasks: [],
        });
      } else if (
        request.method() === "POST" &&
        path.endsWith(`/work-orders/${orderId}/tasks`)
      ) {
        const order = orders.find((item) => item.id === orderId);
        order?.tasks?.push({
          id: "44556677-8899-4aab-bbcc-ddeeff001122",
          title: String(body.title),
          status: "open",
        });
      } else if (request.method() === "PATCH" && path.endsWith(`/work-orders/${orderId}`)) {
        const order = orders.find((item) => item.id === orderId);
        if (order) order.status = String(body.status);
      } else if (request.method() === "PATCH" && path.includes(`/work-orders/${orderId}/tasks/`)) {
        const task = orders.find((item) => item.id === orderId)?.tasks?.find((item) => item.id === path.split("/").at(-1));
        if (task) task.status = String(body.status);
      } else {
        await route.fulfill({
          status: 404,
          json: { detail: "Unexpected Work Management operation" },
        });
        return;
      }
      await fixtureResponse(route, { ok: true });
    },
  );

  await scenario.step("See the installed work order register", async () => {
    await page.goto(`${tenant}/plugins/${enfoldPlugin}/work-orders`);
    await expect(
      page.getByRole("heading", { name: "Work orders", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("Repair lobby lift")).toBeVisible();
    await expect(page.getByText("WO-2026-0042")).toBeVisible();
    await expect(page.getByText("Harbour Court · Lobby")).toBeVisible();
    await expect(page.getByText("Open work").first()).toBeVisible();
    await expect(page.getByRole("tab", { name: /Overdue/ })).toBeVisible();
    await expect(
      page.locator("[data-plugin-page='enfold-work-management.work-orders']"),
    ).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
  });

  await scenario.step("Create a Site work order", async () => {
    await page.getByRole("button", { name: "Create work order" }).click();
    await page
      .getByRole("textbox", { name: "Work order title" })
      .fill("Replace corridor lights");
    await page
      .getByTestId("work-order-create-form")
      .getByRole("button", { name: "Create work order" })
      .click();
    await expect(page.getByText("Replace corridor lights")).toBeVisible();
    expect(createdRequests).toContainEqual({
      url: `/${enfoldPlugin}/work-orders`,
      body: { title: "Replace corridor lights", priority: "normal" },
    });
  });

  await scenario.step("Open detail and add a task", async () => {
    await page
      .getByRole("link", { name: /WO-2026-0042 Repair lobby lift/ })
      .click();
    await expect(
      page.locator(
        "[data-plugin-page='enfold-work-management.work-order-detail']",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Repair lobby lift" }),
    ).toBeVisible();
    await expect(page.getByText("Inspect lift controller", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Task plan" })).toBeVisible();
    await expect(
      page.locator(
        "[data-plugin-widget-slot='site.work_order.summary'] [data-plugin-widget='enfold-work-management-summary']",
      ),
    ).toBeVisible();
    await page.getByRole("combobox", { name: "Update work-order status" }).selectOption("on_hold");
    await expect(page.getByRole("status").filter({ hasText: "Work order moved to On Hold" })).toBeVisible();
    await page.getByRole("combobox", { name: "Status for Inspect lift controller" }).selectOption("completed");
    await expect(page.getByText("1 / 1 complete")).toBeVisible();
    await page
      .getByRole("textbox", { name: "Task title" })
      .fill("Confirm replacement part");
    await page.getByRole("button", { name: "Add task" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Task added" }),
    ).toBeVisible();
    await expect(page.getByText("Confirm replacement part", { exact: true })).toBeVisible();
    await expect(page.getByText("1 / 2 complete")).toBeVisible();
    expect(createdRequests).toContainEqual({
      url: `/${enfoldPlugin}/work-orders/${orderId}/tasks`,
      body: { title: "Confirm replacement part", estimated_hours: 1 },
    });
    expect(createdRequests).toContainEqual({
      url: `/${enfoldPlugin}/work-orders/${orderId}`,
      body: { status: "on_hold" },
    });
    expect(createdRequests).toContainEqual({
      url: `/${enfoldPlugin}/work-orders/${orderId}/tasks/${taskId}`,
      body: { status: "completed" },
    });
  });

  await scenario.step(
    "Render Work Management widgets in the Site dashboard slots",
    async () => {
      await page.goto(`${tenant}/admin`);
      await page.locator("main").first().evaluate((element) => element.scrollTo(0, 0));
      await expect(
        page.locator("[data-plugin-widget='enfold-work-management']").first(),
      ).toBeVisible();
      await expect(page.getByRole("heading", { name: "My work" })).toHaveCount(
        1,
      );
      await expect(
        page.getByRole("heading", { name: "Work order attention" }),
      ).toHaveCount(1);
      await expect(
        page.getByText("Replace corridor lights").first(),
      ).toBeVisible();
      await expect(
        page.locator(
          "[data-plugin-widget-slot='site.dashboard.after_metrics']",
        ),
      ).toBeVisible();
      await expect(
        page.locator("[data-plugin-widget='enfold-work-management-summary']"),
      ).toBeVisible();
      await expect(
        page.locator(
          "[data-plugin-widget-slot='site.dashboard.after_insights']",
        ),
      ).toBeVisible();
    },
  );

  await scenario.step(
    "Inspect the lower Work Management dashboard slot",
    async () => {
      const attentionSlot = page.locator(
        "[data-plugin-widget-slot='site.dashboard.after_insights']",
      );
      await attentionSlot.scrollIntoViewIfNeeded();
      await expect(
        attentionSlot.getByRole("heading", { name: "Work order attention" }),
      ).toBeVisible();
    },
  );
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
          version: "0.1.0",
          enabled: true,
          manifest: {},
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
