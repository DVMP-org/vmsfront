import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import {
  WM_IDS,
  WORK_MANAGEMENT_PLUGIN,
  createWorkManagementState,
  installWorkManagementFixture,
  makeCalendar,
  makeDetail,
  makeForecast,
  makeIntakeRequest,
  makeKpiReport,
  makeOrder,
  makeSlaReport,
  makeTask,
  makeWorkload,
  makeWorkers,
  type WorkManagementState,
} from "../fixtures/work-management";

const plugin = WORK_MANAGEMENT_PLUGIN;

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

async function installSite(
  page: Parameters<typeof installCanonicalApi>[0],
  context: Parameters<typeof seedSession>[0],
  state: WorkManagementState,
) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", {
      configurable: true,
      get: () => true,
    });
  });
  await installCanonicalApi(page, { role: "admin", useCase: "residential" });
  const tenant = await seedSession(context, { useCase: "residential" });
  await installWorkManagementFixture(page, state);
  return tenant;
}

test("routes a Core maintenance intake request into a planned work order", async ({
  context,
  page,
  scenario,
}) => {
  const state = createWorkManagementState({
    orders: [],
    details: {},
    myWork: [],
    intake: [makeIntakeRequest()],
    suggestions: {},
    forecast: {},
  });
  const tenant = await installSite(page, context, state);

  await scenario.step("Review unlinked maintenance requests in intake", async () => {
    await page.goto(`${tenant}/plugins/${plugin}/intake`);
    await expect(
      page.getByRole("heading", { name: "Work intake", level: 1 }),
    ).toBeVisible();
    await expect(
      page.locator("[data-plugin-page='work-management.work-intake']"),
    ).toBeVisible();
    await expect(
      page.getByText("Lobby intercom buzzing continuously"),
    ).toBeVisible();
    await expect(page.getByText(/Reported .* by Ada Okafor/)).toBeVisible();
    await expect(page.getByText("SLA breached")).toBeVisible();
    await expect(page.getByText("Showing 1 of 1 unlinked requests")).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Work Management views" }),
    ).toHaveCount(0);
    const mobile = await openWorkspaceNavigation(page);
    await expect(
      page
        .locator('[data-plugin-navigation="work-management"]')
        .getByRole("link", { name: "Work intake", exact: true }),
    ).toBeVisible();
    await closeWorkspaceNavigation(page, mobile);
    await expect(page.locator("iframe")).toHaveCount(0);
  });

  await scenario.step("Convert the request into a work order", async () => {
    await page.getByRole("button", { name: "Convert to work order" }).click();
    await expect(
      page.getByText(
        /Converted "Lobby intercom buzzing continuously" into WO-2026-0148\./,
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Open WO-2026-0148" }),
    ).toBeVisible();
    await expect(page.getByText("No intake requests")).toBeVisible();
    expect(state.requests).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/intake/${WM_IDS.requestId}`,
      query: {},
      body: {},
    });
  });

  await scenario.step("Open the converted work order", async () => {
    await page.getByRole("link", { name: "Open WO-2026-0148" }).click();
    await expect(
      page.locator("[data-plugin-page='work-management.work-order-detail']"),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Lobby intercom buzzing continuously",
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Work Management · WO-2026-0148/)).toBeVisible();
    await expect(page.getByText("Triaged").first()).toBeVisible();
    await expect(page.getByText("Electrical").first()).toBeVisible();
  });
});

test("reviews SLA, KPI and team workload reports", async ({
  context,
  page,
  scenario,
}) => {
  const filteredSla = makeSlaReport({
    summary: {
      total_orders: 3,
      response_tracked: 3,
      response_met: 3,
      response_breached: 0,
      response_pending: 0,
      response_compliance_rate: 1,
      resolution_tracked: 2,
      resolution_met: 1,
      resolution_breached: 1,
      resolution_pending: 0,
      resolution_compliance_rate: 0.5,
    },
    by_priority: [
      {
        priority: "urgent",
        total_orders: 3,
        response_tracked: 3,
        response_met: 3,
        response_breached: 0,
        response_pending: 0,
        response_compliance_rate: 1,
        resolution_tracked: 2,
        resolution_met: 1,
        resolution_breached: 1,
        resolution_pending: 0,
        resolution_compliance_rate: 0.5,
      },
    ],
    by_category: [
      {
        category: "plumbing",
        total_orders: 3,
        response_tracked: 3,
        response_met: 3,
        response_breached: 0,
        response_pending: 0,
        response_compliance_rate: 1,
        resolution_tracked: 2,
        resolution_met: 1,
        resolution_breached: 1,
        resolution_pending: 0,
        resolution_compliance_rate: 0.5,
      },
    ],
  });
  const filteredKpi = makeKpiReport({
    summary: {
      total_orders: 3,
      active_orders: 1,
      completed_orders: 2,
      cancelled_orders: 0,
      response_time_hours: 1.5,
      mttr_hours: 9,
      backlog_age_hours: 3,
      oldest_backlog_age_hours: 12,
      backlog_buckets: {
        under_24h: 1,
        days_1_to_3: 0,
        days_3_to_7: 0,
        over_7_days: 0,
      },
    },
  });
  const state = createWorkManagementState({
    orders: [],
    details: {},
    myWork: [],
    suggestions: {},
    forecast: {},
    filteredSla,
    filteredKpi,
  });
  const tenant = await installSite(page, context, state);

  await scenario.step("Review SLA, KPI and team workload reports", async () => {
    await page.goto(`${tenant}/plugins/${plugin}/reports`);
    await expect(
      page.getByRole("heading", { name: "Reports & workload", level: 1 }),
    ).toBeVisible();
    await expect(
      page.locator("[data-plugin-page='work-management.work-reports']"),
    ).toBeVisible();

    await expect(page.getByText("Avg response", { exact: true })).toBeVisible();
    await expect(page.getByText("MTTR", { exact: true })).toBeVisible();
    await expect(page.getByText("Backlog age", { exact: true })).toBeVisible();
    await expect(page.getByText("SLA compliance", { exact: true })).toBeVisible();
    await expect(page.getByText("Logged cost", { exact: true })).toBeVisible();
    await expect(page.getByText("2.5h", { exact: true })).toBeVisible();
    await expect(page.getByText("18h", { exact: true })).toBeVisible();
    await expect(page.getByText("6h", { exact: true })).toBeVisible();
    await expect(page.getByText("Oldest 52h")).toBeVisible();
    await expect(page.getByText("75%", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("NGN 487500")).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "SLA activity" }),
    ).toBeVisible();
    await expect(
      page.getByText("4 of 5 response met · Resolution 3 of 4").first(),
    ).toBeVisible();
    await expect(page.getByText("Resolution 75%").first()).toBeVisible();
    await expect(page.getByText("Response 75% · Resolution 67%")).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Team workload" }),
    ).toBeVisible();
    await expect(page.getByText("Maya Chen", { exact: true })).toBeVisible();
    await expect(page.getByText("Over capacity next week.")).toBeVisible();
    await expect(page.getByText("16h planned", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Work Management views" }),
    ).toHaveCount(0);
  });

  await scenario.step("Filter reports by priority and category", async () => {
    await page.getByRole("combobox", { name: /Priority/ }).selectOption("urgent");
    await page.getByRole("textbox", { name: /Category/ }).fill("plumbing");
    await page.getByRole("button", { name: "Apply" }).click();

    await expect(page.getByText("1.5h", { exact: true })).toBeVisible();
    await expect(page.getByText("9h", { exact: true })).toBeVisible();
    await expect(page.getByText("3h", { exact: true })).toBeVisible();
    await expect(page.getByText("100%", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Response 100% · Resolution 50%")).toBeVisible();
    expect(
      state.requests.some(
        (request) =>
          request.method === "GET" &&
          request.path.endsWith("/work-orders/reports/sla") &&
          request.query.priority === "urgent" &&
          request.query.category === "plumbing",
      ),
    ).toBe(true);
    expect(
      state.requests.some(
        (request) =>
          request.method === "GET" &&
          request.path.endsWith("/work-orders/reports/kpis") &&
          request.query.priority === "urgent" &&
          request.query.category === "plumbing",
      ),
    ).toBe(true);
  });
});

test("assigns the recommended Site employee from ranked suggestions", async ({
  context,
  page,
  scenario,
}) => {
  const workers = makeWorkers();
  const state = createWorkManagementState({
    orders: [
      makeOrder({
        status: "open",
        assigned_to_employee_name: null,
        assigned_to_employee_id: null,
      }),
    ],
    details: {
      [WM_IDS.orderId]: makeDetail({
        status: "open",
        assigned_to_employee_name: null,
        assigned_to_employee_id: null,
      }),
    },
    myWork: [],
    workers: [workers[1], workers[0]],
  });
  const tenant = await installSite(page, context, state);

  await scenario.step("Open the work order plan", async () => {
    await page.goto(
      `${tenant}/plugins/${plugin}/work-orders/${WM_IDS.orderId}`,
    );
    await expect(
      page.getByRole("heading", { name: "Repair lobby lift", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("Inspect lift controller", { exact: true })).toBeVisible();
    await expect(page.getByText("Task plan")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Assign employee" }),
    ).toBeVisible();
  });

  await scenario.step("Review ranked assignment suggestions", async () => {
    await page.getByRole("button", { name: "Assign employee" }).click();
    const dialog = page.getByRole("dialog", { name: "Assign Site employee" });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText("Suggested for this work order"),
    ).toBeVisible();
    await expect(
      dialog.getByText("Maya Chen", { exact: true }).first(),
    ).toBeVisible();
    await expect(dialog.getByText("EMP-001", { exact: true }).first()).toBeVisible();
    await expect(
      dialog.getByText("Recommended", { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByText(
        "Available · Category match · Low open workload",
      ),
    ).toBeVisible();

    const employeeSelect = dialog.getByRole("combobox", {
      name: /Site employee/,
    });
    await expect(employeeSelect).toHaveValue(WM_IDS.secondEmployeeId);
    await dialog.getByRole("button", { name: "Select" }).first().click();
    await expect(employeeSelect).toHaveValue(WM_IDS.employeeId);
    await expect(dialog.getByRole("button", { name: "Assign employee" })).toBeEnabled();
  });

  await scenario.step("Assign the recommended Site employee", async () => {
    const dialog = page.getByRole("dialog", { name: "Assign Site employee" });
    await dialog.getByRole("button", { name: "Assign employee" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Assignment added." }),
    ).toBeVisible();
    await expect(page.getByText("Maya Chen", { exact: true }).last()).toBeVisible();
    await expect(page.getByText("Task owner", { exact: true })).toBeVisible();
    expect(
      state.requests.some(
        (request) =>
          request.method === "POST" &&
          request.path.endsWith(
            `/work-orders/${WM_IDS.orderId}/assignments`,
          ) &&
          request.body.site_employee_id === WM_IDS.employeeId &&
          request.body.assignment_role === "task_owner",
      ),
    ).toBe(true);
  });
});

test("reviews the Site work register, planning views and dashboard widgets", async ({
  context,
  page,
  scenario,
}) => {
  const primaryOrder = makeOrder({
    status: "assigned",
    assigned_to_employee_name: "Maya Chen",
    assigned_to_employee_id: WM_IDS.employeeId,
  });
  const state = createWorkManagementState({
    orders: [
      primaryOrder,
      makeOrder({
        id: WM_IDS.newOrderId,
        reference: "WO-2026-0043",
        title: "Resolve corridor light outage",
        description: "Two corridor lights stay off after the breaker reset.",
        category: "electrical",
        priority: "normal",
        status: "resolved",
        task_count: 2,
        completed_task_count: 2,
        assigned_to_employee_name: "Daniel Okafor",
        assigned_to_employee_id: WM_IDS.secondEmployeeId,
      }),
    ],
    details: {
      [WM_IDS.orderId]: makeDetail({
        status: "assigned",
        assigned_to_employee_name: "Maya Chen",
        assigned_to_employee_id: WM_IDS.employeeId,
        tasks: [makeTask({ status: "open" })],
      }),
    },
    myWork: [primaryOrder],
    calendar: makeCalendar(),
    templates: [],
    forecast: {
      [WM_IDS.orderId]: makeForecast(),
    },
  });
  const tenant = await installSite(page, context, state);

  await scenario.step(
    "Review the Site work register and Work Management submenu",
    async () => {
      await page.goto(`${tenant}/plugins/${plugin}/work-orders`);
      await expect(
        page.getByRole("heading", { name: "Work orders", level: 1 }),
      ).toBeVisible();
      await expect(page.getByText("Repair lobby lift")).toBeVisible();
      await expect(page.getByText("WO-2026-0042")).toBeVisible();
      await expect(
        page.getByRole("cell", { name: "Harbour Court · Lobby" }).first(),
      ).toBeVisible();
      await expect(page.getByText("Active work orders")).toBeVisible();
      await expect(page.getByRole("tab", { name: /Overdue/ })).toBeVisible();
      await expect(
        page.locator("[data-plugin-page='work-management.work-orders']"),
      ).toBeVisible();
      const mobile = await openWorkspaceNavigation(page);
      const navigation = page.locator(
        '[data-plugin-navigation="work-management"]',
      );
      await expect(
        navigation.getByText("Work Management", { exact: true }),
      ).toBeVisible();
      const operationsMenu = navigation.getByRole("button", {
        name: "Operations",
      });
      await expect(operationsMenu).toHaveAttribute("aria-expanded", "true");
      await expect(
        navigation.getByRole("link", { name: "Work orders", exact: true }),
      ).toHaveAttribute("aria-current", "page");
      for (const [menuName, label] of [
        [null, "My work"],
        [null, "Work calendar"],
        ["Planning", "Work templates"],
        ["Planning", "Work intake"],
        ["Insights", "Work reports"],
      ] as const) {
        if (menuName) {
          const menu = navigation.getByRole("button", { name: menuName });
          if ((await menu.getAttribute("aria-expanded")) !== "true") {
            await menu.click();
          }
        }
        await expect(
          navigation.getByRole("link", { name: label, exact: true }),
        ).toBeVisible();
      }
      await page.mouse.move(900, 12);
      await page.waitForTimeout(450);
      await expect(
        navigation.getByRole("link", { name: "Work order detail", exact: true }),
      ).toHaveCount(0);
      await closeWorkspaceNavigation(page, mobile);
      await expect(page.locator("iframe")).toHaveCount(0);
    },
  );

  await scenario.step("Create a Site work order", async () => {
    await page.getByRole("button", { name: "New work order" }).click();
    const createDialog = page.getByRole("dialog", {
      name: "Create a work order",
    });
    await createDialog
      .getByRole("textbox", { name: /Title/ })
      .fill("Replace corridor lights");
    await createDialog
      .getByRole("textbox", { name: /Description/ })
      .fill("Replace two failed corridor light fittings above the stairwell.");
    await createDialog
      .getByRole("combobox", { name: /Place/ })
      .selectOption(WM_IDS.placeId);
    await createDialog
      .getByRole("combobox", { name: /Category/ })
      .selectOption("electrical");
    await createDialog
      .getByRole("combobox", { name: /Priority/ })
      .selectOption("high");
    await createDialog
      .getByRole("button", { name: "Create work order" })
      .click();
    await expect(
      createDialog,
    ).toBeHidden();
    await expect(page.getByText("Replace corridor lights")).toBeVisible();
    expect(state.requests).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders`,
      query: {},
      body: {
        title: "Replace corridor lights",
        description:
          "Replace two failed corridor light fittings above the stairwell.",
        place_id: WM_IDS.placeId,
        category: "electrical",
        priority: "high",
      },
    });
  });

  await scenario.step("Update the work order and add a task", async () => {
    await page
      .getByRole("row", { name: /WO-2026-0042/ })
      .getByRole("link")
      .click();
    await expect(
      page.locator("[data-plugin-page='work-management.work-order-detail']"),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Repair lobby lift", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("Work order pulse")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Change work-order status" })
      .click();
    await page
      .getByRole("menuitem", { name: /In progress/ })
      .click();
    await expect(
      page.getByRole("status").filter({ hasText: "Work order moved to In progress" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Change status for Inspect lift controller" })
      .click();
    await page
      .getByRole("menuitem", { name: "Completed", exact: true })
      .click();
    await expect(page.getByText("1 / 1 complete")).toBeVisible();
    await page.getByRole("button", { name: "Add task" }).click();
    const taskDialog = page.getByRole("dialog", { name: "Add task" });
    await taskDialog
      .getByRole("textbox", { name: /Task title/ })
      .fill("Confirm replacement part");
    await taskDialog.getByRole("button", { name: "Add task" }).click();
    await expect(taskDialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Task added to this work order." }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Confirm replacement part" }),
    ).toBeVisible();
    await expect(page.getByText("1 / 2 complete")).toBeVisible();
    expect(state.requests).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/tasks`,
      query: {},
      body: { title: "Confirm replacement part" },
    });
    expect(state.requests).toContainEqual({
      method: "PATCH",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}`,
      query: {},
      body: { status: "in_progress" },
    });
    expect(state.requests).toContainEqual({
      method: "PATCH",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.taskId}`,
      query: {},
      body: { status: "completed" },
    });
  });

  await scenario.step("Review the monthly work calendar", async () => {
    await page.goto(`${tenant}/plugins/${plugin}/calendar`);
    await expect(
      page.getByRole("heading", { name: "Work calendar", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Working week" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /WO-2026-0042/ }).first(),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Upcoming" })).toBeVisible();
    await page.getByText("Timezone, hours & holidays").click();
    await expect(page.getByRole("textbox", { name: /Timezone/ })).toHaveValue(
      "Africa/Lagos",
    );
  });

  await scenario.step("Save the Site working calendar", async () => {
    await page
      .getByRole("textbox", { name: /Holidays/ })
      .fill("2026-12-25\n2026-12-31");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Working calendar saved." }),
    ).toBeVisible();
    expect(
      state.requests.some(
        (request) =>
          request.method === "PUT" &&
          request.path.endsWith("/work-orders/working-calendar") &&
          request.body.timezone === "Africa/Lagos" &&
          Array.isArray(request.body.holidays) &&
          request.body.holidays.includes("2026-12-31"),
      ),
    ).toBe(true);
  });

  await scenario.step("Create a reusable planning template", async () => {
    await page.goto(`${tenant}/plugins/${plugin}/templates`);
    await expect(
      page.getByRole("heading", { name: "Work templates", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("No templates yet. Create the first one.")).toBeVisible();
    await page.getByRole("textbox", { name: /Template name/ }).fill("Lobby lighting checklist");
    await page.getByRole("textbox", { name: /Category/ }).fill("electrical");
    await page
      .getByPlaceholder("When should a planner use this template?")
      .fill("Standard replacement for corridor light fittings.");
    await page.getByRole("textbox", { name: "Task title" }).fill("Replace corridor lamps");
    await page.getByRole("button", { name: "Create template" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Template created." }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Lobby lighting checklist/ }),
    ).toBeVisible();
    expect(
      state.requests.some(
        (request) =>
          request.method === "POST" &&
          request.path.endsWith("/templates") &&
          request.body.name === "Lobby lighting checklist" &&
          Array.isArray(request.body.tasks) &&
          request.body.tasks[0]?.title === "Replace corridor lamps",
      ),
    ).toBe(true);
  });

  await scenario.step("Review the forecast timeline for the work order", async () => {
    await page.goto(
      `${tenant}/plugins/${plugin}/work-orders/${WM_IDS.orderId}/timeline`,
    );
    await expect(
      page.getByRole("heading", { name: "Repair lobby lift", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Scheduled sequence" }),
    ).toBeVisible();
    await expect(
      page.getByText("Replace controller board").first(),
    ).toBeVisible();
    await expect(page.getByText("Critical").first()).toBeVisible();
    await expect(
      page.locator("[data-plugin-page='work-management.work-order-timeline']"),
    ).toBeVisible();
  });

  await scenario.step("Pause and resume assigned work from My work", async () => {
    await page.goto(`${tenant}/plugins/${plugin}/my-work`);
    await expect(
      page.getByRole("heading", { name: "My work", level: 1 }),
    ).toBeVisible();
    await expect(
      page.locator("[data-plugin-page='work-management.my-work']"),
    ).toBeVisible();
    await expect(page.getByText("Repair lobby lift")).toBeVisible();
    await expect(page.getByText("Confirm replacement part", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Pause work" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Paused WO-2026-0042." }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Start work" })).toBeVisible();
    await page.getByRole("button", { name: "Start work" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Started WO-2026-0042." }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Pause work" })).toBeVisible();
    expect(
      state.requests.some(
        (request) =>
          request.method === "PATCH" &&
          request.path.endsWith(`/work-orders/${WM_IDS.orderId}`) &&
          request.body.status === "assigned",
      ),
    ).toBe(true);
    expect(
      state.requests.some(
        (request) =>
          request.method === "PATCH" &&
          request.path.endsWith(`/work-orders/${WM_IDS.orderId}`) &&
          request.body.status === "in_progress",
      ),
    ).toBe(true);
  });

  await scenario.step("Switch My work between board and table views", async () => {
    await expect(page.getByRole("tab", { name: /Board/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(
      page.getByRole("heading", { name: "Assigned", level: 2 }),
    ).toBeVisible();
    await page.getByRole("tab", { name: /Table/ }).click();
    await expect(page.getByRole("tab", { name: /Table/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("table")).toBeVisible();
    await expect(
      page.getByRole("cell", { name: /WO-2026-0042/ }).first(),
    ).toBeVisible();
    await expect(page).toHaveURL(/view=table/);
    await page.getByRole("tab", { name: /Board/ }).click();
    await expect(page.getByRole("tab", { name: /Board/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page).not.toHaveURL(/view=table/);
  });

  await scenario.step(
    "Render Work Management widgets in the Site dashboard slots",
    async () => {
      await page.goto(`${tenant}/admin`);
      await page
        .locator("main")
        .first()
        .evaluate((element) => element.scrollTo(0, 0));
      await expect(page.getByRole("heading", { name: "My work" })).toHaveCount(1);
      const metricsSlot = page.locator(
        "[data-plugin-widget-slot='site.dashboard.after_metrics']",
      );
      await expect(metricsSlot).toBeVisible();
      await expect(
        metricsSlot.locator(
          "[data-plugin-widget-key='work-management.my_work']",
        ),
      ).toHaveAttribute("data-plugin-widget-span", "6");
      await expect(
        metricsSlot.locator(
          "[data-plugin-widget-key='work-management.work_order_pulse']",
        ),
      ).toHaveAttribute("data-plugin-widget-span", "6");
      await expect(metricsSlot.getByText("Work order pulse")).toBeVisible();
      await expect(
        page.locator("[data-plugin-widget='work-management-summary']"),
      ).toBeVisible();
    },
  );
});

test("shows current and unscheduled work on the calendar", async ({
  context,
  page,
  scenario,
}) => {
  const currentOrder = makeOrder({
    id: WM_IDS.newOrderId,
    reference: "WO-2026-0043",
    title: "Repair corridor door closer",
    due_at: null,
    scheduled_for: null,
    status: "in_progress",
    assigned_to_employee_name: "Maya Chen",
    assigned_to_employee_id: WM_IDS.employeeId,
  });
  const state = createWorkManagementState({
    orders: [currentOrder],
    details: {},
    myWork: [currentOrder],
    calendar: makeCalendar(),
  });
  const tenant = await installSite(page, context, state);

  await scenario.step("Review current and unscheduled work on the calendar", async () => {
    await page.goto(`${tenant}/plugins/${plugin}/calendar`);
    await expect(
      page.getByRole("heading", { name: "Work calendar", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Current work" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Upcoming" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /WO-2026-0043/ }).first(),
    ).toBeVisible();
    await expect(page.getByText("No date", { exact: true })).toBeVisible();
    await expect(page.getByText("No dated work orders")).toBeVisible();
  });
});
