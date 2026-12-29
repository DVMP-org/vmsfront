import type { Route } from "@playwright/test";
import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

const workManagementPlugin = "work-management";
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
    `${workManagementPlugin}.work_orders.list`,
    "GET",
    "work-orders",
    `${workManagementPlugin}.work_orders.view`,
  ),
  operation(
    `${workManagementPlugin}.work_orders.my_work`,
    "GET",
    "work-orders/my-work",
    `${workManagementPlugin}.work_orders.view`,
  ),
  operation(
    `${workManagementPlugin}.work_orders.places`,
    "GET",
    "work-orders/places",
    `${workManagementPlugin}.work_orders.view`,
  ),
  operation(
    `${workManagementPlugin}.work_orders.assignable_workers`,
    "GET",
    "work-orders/assignable-workers",
    `${workManagementPlugin}.work_orders.assign`,
  ),
  operation(
    `${workManagementPlugin}.work_orders.get`,
    "GET",
    "work-orders/{order_id}",
    `${workManagementPlugin}.work_orders.view`,
    {},
    [],
    { order_id: { type: "string", format: "uuid" } },
  ),
  operation(
    `${workManagementPlugin}.work_orders.update`,
    "PATCH",
    "work-orders/{order_id}",
    `${workManagementPlugin}.work_orders.manage`,
    {
      title: { type: "string", minLength: 1, maxLength: 180 },
      description: { type: "string" },
      place_id: { type: "string", format: "uuid" },
      priority: { type: "string", enum: ["low", "normal", "high", "urgent"] },
      due_at: { type: "string", format: "date-time" },
      status: {
        type: "string",
        enum: [
          "open",
          "assigned",
          "in_progress",
          "on_hold",
          "completed",
          "changes_requested",
          "cancelled",
        ],
      },
    },
    [],
    { order_id: { type: "string", format: "uuid" } },
  ),
  operation(
    `${workManagementPlugin}.work_orders.create`,
    "POST",
    "work-orders",
    `${workManagementPlugin}.work_orders.manage`,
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
    `${workManagementPlugin}.work_orders.tasks.create`,
    "POST",
    "work-orders/{order_id}/tasks",
    `${workManagementPlugin}.work_orders.manage`,
    {
      title: { type: "string", minLength: 1, maxLength: 180 },
      description: { type: "string" },
      parent_task_id: { type: "string", format: "uuid" },
      due_at: { type: "string", format: "date-time" },
      estimated_hours: { type: "number", minimum: 0 },
    },
    ["title"],
    { order_id: { type: "string", format: "uuid" } },
  ),
  operation(
    `${workManagementPlugin}.work_orders.tasks.update`,
    "PATCH",
    "work-orders/{order_id}/tasks/{task_id}",
    `${workManagementPlugin}.work_orders.manage`,
    {
      title: { type: "string", minLength: 1, maxLength: 180 },
      description: { type: "string" },
      parent_task_id: { type: "string", format: "uuid" },
      due_at: { type: "string", format: "date-time" },
      estimated_hours: { type: "number", minimum: 0 },
      status: {
        type: "string",
        enum: [
          "open",
          "assigned",
          "in_progress",
          "on_hold",
          "completed",
          "changes_requested",
          "cancelled",
        ],
      },
    },
    [],
    {
      order_id: { type: "string", format: "uuid" },
      task_id: { type: "string", format: "uuid" },
    },
  ),
  operation(
    `${workManagementPlugin}.work_orders.tasks.delete`,
    "DELETE",
    "work-orders/{order_id}/tasks/{task_id}",
    `${workManagementPlugin}.work_orders.manage`,
    {},
    [],
    {
      order_id: { type: "string", format: "uuid" },
      task_id: { type: "string", format: "uuid" },
    },
  ),
  operation(
    `${workManagementPlugin}.work_orders.assignments.create`,
    "POST",
    "work-orders/{order_id}/assignments",
    `${workManagementPlugin}.work_orders.assign`,
    {
      user_id: { type: "string", format: "uuid" },
      task_id: { type: "string", format: "uuid" },
      assignment_role: {
        type: "string",
        enum: [
          "lead_manager",
          "supporting_manager",
          "task_owner",
          "assignee",
          "reviewer",
          "follower",
        ],
      },
      allocated_hours: { type: "number", minimum: 0 },
    },
    ["user_id", "assignment_role"],
    { order_id: { type: "string", format: "uuid" } },
  ),
  operation(
    `${workManagementPlugin}.work_orders.assignments.revoke`,
    "POST",
    "work-orders/{order_id}/assignments/{assignment_id}/revoke",
    `${workManagementPlugin}.work_orders.assign`,
    { reason: { type: "string", maxLength: 240 } },
    [],
    {
      order_id: { type: "string", format: "uuid" },
      assignment_id: { type: "string", format: "uuid" },
    },
  ),
];

function workOrderManifest() {
  return {
    prefix: `/${workManagementPlugin}`,
    contributes: {
      routes: [
        {
          key: `${workManagementPlugin}.work-orders`,
          title: "Work orders",
          path: "/work-orders",
          permission: `${workManagementPlugin}.work_orders.view`,
          layout: "admin",
          exportName: "WorkOrdersPage",
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
        {
          key: `${workManagementPlugin}.work-order-detail`,
          title: "Work order detail",
          path: "/work-orders/:orderId",
          permission: `${workManagementPlugin}.work_orders.view`,
          layout: "admin",
          exportName: "WorkOrderDetailPage",
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
      ],
      widgets: [
        {
          key: `${workManagementPlugin}.my_work`,
          title: "My work",
          slot: "site.dashboard.after_metrics",
          permission: `${workManagementPlugin}.work_orders.view`,
          grid_span: 6,
          domains: ["residential", "commercial", "hospitality", "mixed_use"],
        },
        {
          key: `${workManagementPlugin}.work_order_summary`,
          title: "Work order summary",
          slot: "site.work_order.summary",
          permission: `${workManagementPlugin}.work_orders.view`,
          grid_span: 12,
        },
        {
          key: `${workManagementPlugin}.work_order_pulse`,
          title: "Work order pulse",
          slot: "site.dashboard.after_metrics",
          permission: `${workManagementPlugin}.work_orders.view`,
          exportName: "WorkOrderSummaryWidget",
          grid_span: 12,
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
          version: "0.1.0",
          enabled: true,
          manifest: workOrderManifest(),
        },
      ],
    });
  });
  await page.route(
    `${vmsConfig.apiOrigin}/${workManagementPlugin}/**`,
    async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() === "GET" && path.endsWith("/work-orders/my-work")) {
        await fixtureResponse(
          route,
          orders.filter((order) => order.assignee_name),
        );
        return;
      }
      if (request.method() === "GET" && path.endsWith("/work-orders/places")) {
        await fixtureResponse(route, [
          { id: "place-harbour", name: "Harbour Court · Lobby", kind: "space" },
        ]);
        return;
      }
      if (
        request.method() === "GET" &&
        path.endsWith("/work-orders/assignable-workers")
      ) {
        await fixtureResponse(route, [
          {
            id: "30000000-0000-4000-8000-000000000003",
            display_name: "Lara James",
            role: "employee",
            source: "staff",
          },
        ]);
        return;
      }
      if (
        request.method() === "GET" &&
        path.endsWith(`/work-orders/${orderId}`)
      ) {
        await fixtureResponse(
          route,
          orders.find((order) => order.id === orderId),
        );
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
      } else if (
        request.method() === "PATCH" &&
        path.endsWith(`/work-orders/${orderId}`)
      ) {
        const order = orders.find((item) => item.id === orderId);
        if (order) {
          if (body.status) order.status = String(body.status);
          if (body.title) order.title = String(body.title);
          if (body.priority) order.priority = String(body.priority);
        }
      } else if (
        request.method() === "PATCH" &&
        path.includes(`/work-orders/${orderId}/tasks/`)
      ) {
        const task = orders
          .find((item) => item.id === orderId)
          ?.tasks?.find((item) => item.id === path.split("/").at(-1));
        if (task) {
          if (body.status) task.status = String(body.status);
          if (body.title) task.title = String(body.title);
        }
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
    await page.goto(`${tenant}/plugins/${workManagementPlugin}/work-orders`);
    await expect(
      page.getByRole("heading", { name: "Work orders", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("Repair lobby lift")).toBeVisible();
    await expect(page.getByText("WO-2026-0042")).toBeVisible();
    await expect(page.getByText("Harbour Court · Lobby")).toBeVisible();
    await expect(page.getByText("Open work").first()).toBeVisible();
    await expect(page.getByRole("tab", { name: /Overdue/ })).toBeVisible();
    await expect(
      page.locator("[data-plugin-page='work-management.work-orders']"),
    ).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
    const pluginMenu = page.getByRole("button", {
      name: "Work Management",
    });
    await expect(pluginMenu).toHaveAttribute("aria-expanded", "true");
    await expect(
      page
        .locator('[data-plugin-navigation="work-management"]')
        .getByRole("link", { name: "Work orders", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page
        .locator('[data-plugin-navigation="work-management"]')
        .getByRole("link", { name: "Work order detail", exact: true }),
    ).toHaveCount(0);
  });

  await scenario.step("Create a Site work order", async () => {
    await page.getByRole("button", { name: "New work order" }).click();
    const createDialog = page.getByRole("dialog", {
      name: "Create a work order",
    });
    await createDialog
      .getByRole("textbox", { name: /Title/ })
      .fill("Replace corridor lights");
    await createDialog
      .getByRole("button", { name: "Create work order" })
      .click();
    await expect(page.getByText("Replace corridor lights")).toBeVisible();
    expect(createdRequests).toContainEqual({
      url: `/${workManagementPlugin}/work-orders`,
      body: { title: "Replace corridor lights", priority: "normal" },
    });
  });

  await scenario.step("Open detail and add a task", async () => {
    await page
      .getByRole("link", { name: /WO-2026-0042 Repair lobby lift/ })
      .click();
    await expect(
      page.locator("[data-plugin-page='work-management.work-order-detail']"),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Repair lobby lift" }),
    ).toBeVisible();
    await expect(
      page.getByText("Inspect lift controller", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Task plan" }),
    ).toBeVisible();
    await expect(
      page.locator(
        "[data-plugin-widget-slot='site.work_order.summary'] [data-plugin-widget='work-management-summary']",
      ),
    ).toBeVisible();
    await page
      .getByRole("combobox", { name: "Update work-order status" })
      .selectOption("on_hold");
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Work order moved to On Hold" }),
    ).toBeVisible();
    await page
      .getByRole("combobox", { name: "Status for Inspect lift controller" })
      .selectOption("completed");
    await expect(page.getByText("1 / 1 complete")).toBeVisible();
    await page.getByRole("button", { name: "Add task" }).click();
    const taskDialog = page.getByRole("dialog", { name: "Add task" });
    await taskDialog
      .getByRole("textbox", { name: /Task title/ })
      .fill("Confirm replacement part");
    await taskDialog.getByRole("button", { name: "Add task" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Task added" }),
    ).toBeVisible();
    await expect(
      page.getByText("Confirm replacement part", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("1 / 2 complete")).toBeVisible();
    expect(createdRequests).toContainEqual({
      url: `/${workManagementPlugin}/work-orders/${orderId}/tasks`,
      body: { title: "Confirm replacement part", estimated_hours: 1 },
    });
    expect(createdRequests).toContainEqual({
      url: `/${workManagementPlugin}/work-orders/${orderId}`,
      body: { status: "on_hold" },
    });
    expect(createdRequests).toContainEqual({
      url: `/${workManagementPlugin}/work-orders/${orderId}/tasks/${taskId}`,
      body: { status: "completed" },
    });
  });

  await scenario.step(
    "Render Work Management widgets in the Site dashboard slots",
    async () => {
      await page.goto(`${tenant}/admin`);
      await page
        .locator("main")
        .first()
        .evaluate((element) => element.scrollTo(0, 0));
      await expect(page.getByRole("heading", { name: "My work" })).toHaveCount(
        1,
      );
      const metricsSlot = page.locator(
        "[data-plugin-widget-slot='site.dashboard.after_metrics']",
      );
      await expect(metricsSlot).toBeVisible();
      await expect(
        metricsSlot.locator(
          "[data-plugin-widget-key='work-management.my_work']",
        ),
      ).toHaveAttribute("data-plugin-widget-span", "12");
      await expect(metricsSlot.getByText("Work order pulse")).toBeVisible();
      await expect(
        page.locator("[data-plugin-widget='work-management-summary']"),
      ).toBeVisible();
    },
  );

  await scenario.step(
    "Verify the Work Management widgets fill complete rows",
    async () => {
      const metricsSlot = page.locator(
        "[data-plugin-widget-slot='site.dashboard.after_metrics']",
      );
      await metricsSlot.scrollIntoViewIfNeeded();
      await expect(
        metricsSlot.getByText("My work", { exact: true }),
      ).toBeVisible();
      await expect(metricsSlot.getByText("Work order pulse")).toBeVisible();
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

test("mounts installed plugin routes as submenus under their plugin menu", async ({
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
          version: "0.1.0",
          enabled: true,
          manifest: workOrderManifest(),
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
      const pluginMenu = page.getByRole("button", {
        name: "Work Management",
      });
      await expect(pluginMenu).toBeVisible();
      await expect(pluginMenu).toHaveAttribute("aria-expanded", "true");
      const pluginNavigation = page.locator(
        `[data-plugin-navigation="${workManagementPlugin}"]`,
      );
      const routeLink = pluginNavigation.getByRole("link", {
        name: "Work orders",
        exact: true,
      });
      await expect(routeLink).toHaveAttribute(
        "href",
        new RegExp(`/plugins/${workManagementPlugin}/work-orders/?(?:\\?|$)`),
      );
      await expect(routeLink).toHaveAttribute("aria-current", "page");
      await expect(
        pluginNavigation.getByRole("link", {
          name: "Work order detail",
          exact: true,
        }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Work orders", level: 1 }),
      ).toBeVisible();
    },
  );

  await scenario.step(
    "Navigate to the plugin route from the dashboard sidebar",
    async () => {
      await page.goto(`${tenant}/admin`);
      const pluginMenu = page.getByRole("button", {
        name: "Work Management",
      });
      await expect(pluginMenu).toBeVisible();
      if ((await pluginMenu.getAttribute("aria-expanded")) !== "true") {
        await pluginMenu.click();
      }
      const routeLink = page
        .locator(`[data-plugin-navigation="${workManagementPlugin}"]`)
        .getByRole("link", { name: "Work orders", exact: true });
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
