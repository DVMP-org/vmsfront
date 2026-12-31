import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import {
  WM_IDS,
  WORK_MANAGEMENT_PLUGIN,
  createWorkManagementState,
  installWorkManagementFixture,
  makeChecklistItem,
  makeDetail,
  makeOrder,
  makeTask,
  type WorkManagementState,
} from "../fixtures/work-management";

const plugin = WORK_MANAGEMENT_PLUGIN;
const detailUrl = (tenant: string, orderId: string = WM_IDS.orderId) =>
  `${tenant}/plugins/${plugin}/work-orders/${orderId}`;

const SAMPLE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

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

async function openOrder(
  page: Page,
  context: Parameters<typeof seedSession>[0],
  detailOverrides: Record<string, unknown> = {},
  stateOverrides: Partial<WorkManagementState> = {},
) {
  const detail = makeDetail(detailOverrides);
  const state = createWorkManagementState({
    orders: [
      makeOrder({
        id: detail.id,
        reference: detail.reference,
        title: detail.title,
        status: detail.status,
        review_status: detail.review_status,
        assigned_to_employee_id: detail.assigned_to_employee_id,
        assigned_to_employee_name: detail.assigned_to_employee_name,
        is_on_hold: detail.is_on_hold,
        is_cancelled: detail.is_cancelled,
        task_count: detail.tasks?.length ?? 0,
        completed_task_count: (detail.tasks ?? []).filter(
          (task: Record<string, unknown>) => task.status === "completed",
        ).length,
      }),
    ],
    details: { [detail.id]: detail },
    myWork: [],
    ...stateOverrides,
  });
  const tenant = await installSite(page, context, state);
  await page.goto(detailUrl(tenant, String(detail.id)));
  await expect(
    page.locator("[data-plugin-page='work-management.work-order-detail']"),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: String(detail.title), level: 1 }),
  ).toBeVisible();
  return { tenant, state, detail };
}

function detailRequests(state: WorkManagementState, method: string, suffix: string) {
  return state.requests.filter(
    (request) =>
      request.method === method && request.path.endsWith(suffix),
  );
}

test("creates a work order from the Work orders register", async ({
  context,
  page,
  scenario,
}) => {
  const state = createWorkManagementState({
    orders: [],
    details: {},
    myWork: [],
    suggestions: {},
    forecast: {},
  });
  const tenant = await installSite(page, context, state);

  await scenario.step("Open the Work orders register", async () => {
    await page.goto(`${tenant}/plugins/${plugin}/work-orders`);
    await expect(
      page.getByRole("heading", { name: "Work orders", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("No matching work orders")).toBeVisible();
  });

  await scenario.step("Create a new work order", async () => {
    await page.getByRole("button", { name: "New work order" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Create a work order" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("textbox", { name: /Title/ }).fill("Replace corridor lights");
    await dialog
      .getByRole("textbox", { name: /Description/ })
      .fill("Replace two failed corridor light fittings above the stairwell.");
    await dialog.getByRole("combobox", { name: /Place/ }).selectOption(WM_IDS.placeId);
    await dialog.getByRole("combobox", { name: /Category/ }).selectOption("electrical");
    await dialog.getByRole("combobox", { name: /Priority/ }).selectOption("high");
    await dialog.getByRole("button", { name: "Create work order" }).click();
    await expect(dialog).toBeHidden();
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

  await scenario.step("Open the created work order detail", async () => {
    await page
      .getByRole("row", { name: /Replace corridor lights/ })
      .getByRole("link")
      .click();
    const detail = page.locator("[data-plugin-page='work-management.work-order-detail']");
    await expect(detail).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Replace corridor lights", level: 1 }),
    ).toBeVisible();
    await expect(detail.getByText("Open", { exact: true }).first()).toBeVisible();
    await expect(detail.getByText("Electrical", { exact: true }).first()).toBeVisible();
    await expect(detail.getByText("High", { exact: true }).first()).toBeVisible();
  });
});

test("edits work order details from the More actions menu", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context);

  await scenario.step("Edit the work order details", async () => {
    await page.getByRole("button", { name: "More work-order actions" }).click();
    await page.getByRole("menuitem", { name: /Edit details/ }).click();
    const drawer = page.getByRole("dialog", { name: "Edit work order" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("textbox", { name: /Title/ }).fill("Repair lobby lift controller");
    await drawer
      .getByRole("textbox", { name: /Description/ })
      .fill("Replace the faulty lift controller board and retest the safety circuit.");
    await drawer.getByRole("combobox", { name: /Category/ }).selectOption("electrical");
    await drawer.getByRole("combobox", { name: /Priority/ }).selectOption("high");
    await drawer.getByRole("button", { name: "Save changes" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Work-order details saved." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Repair lobby lift controller", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText("Electrical").first()).toBeVisible();
    await expect(page.getByText("High").first()).toBeVisible();
    expect(
      detailRequests(state, "PATCH", `/work-orders/${WM_IDS.orderId}`).some(
        (request) =>
          request.body.title === "Repair lobby lift controller" &&
          request.body.category === "electrical" &&
          request.body.priority === "high",
      ),
    ).toBe(true);
  });
});

test("moves a work order through lifecycle statuses", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, { status: "open" });

  await scenario.step("Review the open status menu", async () => {
    await page.getByRole("button", { name: "Change work-order status" }).click();
    const menu = page.getByRole("menu", {
      name: "Change work-order status",
    });
    await expect(menu).toBeVisible();
    const box = await menu.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(280);
  });

  await scenario.step("Triage the work order", async () => {
    await page.getByRole("menuitem", { name: /Triaged/ }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Work order moved to Triaged." }),
    ).toBeVisible();
    await expect(page.getByText("Triaged", { exact: true }).first()).toBeVisible();
  });

  await scenario.step("Move the work order to In progress", async () => {
    await page.getByRole("button", { name: "Change work-order status" }).click();
    await page.getByRole("menuitem", { name: /In progress/ }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Work order moved to In progress." }),
    ).toBeVisible();
    await expect(page.getByText("In progress", { exact: true }).first()).toBeVisible();
    const updates = detailRequests(state, "PATCH", `/work-orders/${WM_IDS.orderId}`);
    expect(updates.map((request) => request.body.status)).toEqual([
      "triaged",
      "in_progress",
    ]);
  });
});

test("puts a work order on hold and resumes it", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, { status: "in_progress" });

  await scenario.step("Put the work order on hold", async () => {
    await page.getByRole("button", { name: "More work-order actions" }).click();
    await page.getByRole("menuitem", { name: /Put on hold/ }).click();
    const dialog = page.getByRole("dialog", { name: "Put work order on hold" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Put on hold" }).click();
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("textbox", { name: /Hold reason/ })
      .fill("Waiting for the replacement controller board.");
    await dialog.getByRole("button", { name: "Put on hold" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Work order put on hold." }),
    ).toBeVisible();
    await expect(page.getByText("Work order on hold")).toBeVisible();
    await expect(
      page.getByText("Waiting for the replacement controller board."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Resume", exact: true }),
    ).toBeVisible();
    expect(detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/hold`)).toContainEqual(
      {
        method: "POST",
        path: `/${plugin}/work-orders/${WM_IDS.orderId}/hold`,
        query: {},
        body: { reason: "Waiting for the replacement controller board." },
      },
    );
  });

  await scenario.step("Resume the work order", async () => {
    await page.getByRole("button", { name: "Resume", exact: true }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Work order resumed." }),
    ).toBeVisible();
    await expect(page.getByText("Work order on hold")).toHaveCount(0);
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/resume`),
    ).toHaveLength(1);
  });
});

test("cancels a work order with a reason", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, { status: "open" });

  await page.getByRole("button", { name: "More work-order actions" }).click();
  await page.getByRole("menuitem", { name: /Cancel work order/ }).click();
  const dialog = page.getByRole("dialog", { name: "Cancel work order" });
  await expect(dialog).toBeVisible();

  await scenario.step("Validate and submit the cancellation", async () => {
    await dialog.getByRole("button", { name: "Cancel work order" }).click();
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("textbox", { name: /Cancellation reason/ })
      .fill("Duplicate request raised by the resident.");
    await dialog.getByRole("button", { name: "Cancel work order" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Work order cancelled." }),
    ).toBeVisible();
    await expect(page.getByText("Work order cancelled", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Duplicate request raised by the resident."),
    ).toBeVisible();
    await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/cancel`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/cancel`,
      query: {},
      body: { reason: "Duplicate request raised by the resident." },
    });
  });
});

test("assigns a Site employee to a task and revokes the assignment", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    status: "open",
    assigned_to_employee_id: null,
    assigned_to_employee_name: null,
  });

  await scenario.step("Assign a Site employee to a task", async () => {
    await page.getByRole("button", { name: "Assign employee" }).click();
    const drawer = page.getByRole("dialog", { name: "Assign Site employee" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText("Suggested for this work order")).toBeVisible();
    await expect(
      drawer.getByRole("combobox", { name: /Site employee/ }),
    ).toHaveValue(WM_IDS.employeeId);
    await drawer
      .getByRole("combobox", { name: /Site employee/ })
      .selectOption(WM_IDS.secondEmployeeId);
    await drawer
      .getByRole("combobox", { name: /Assignment role/ })
      .selectOption("reviewer");
    await drawer.getByRole("combobox", { name: /Task/ }).selectOption(WM_IDS.taskId);
    await drawer.getByRole("button", { name: "Assign employee" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Assignment added." }),
    ).toBeVisible();
    await expect(page.getByText("Daniel Okafor", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Reviewer · Inspect lift controller")).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/assignments`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/assignments`,
      query: {},
      body: {
        site_employee_id: WM_IDS.secondEmployeeId,
        task_id: WM_IDS.taskId,
        assignment_role: "reviewer",
      },
    });
  });

  await scenario.step("Surface duplicate assignment errors from the API", async () => {
    await page.getByRole("button", { name: "Assign employee" }).click();
    const drawer = page.getByRole("dialog", { name: "Assign Site employee" });
    await expect(drawer).toBeVisible();
    await drawer
      .getByRole("combobox", { name: /Site employee/ })
      .selectOption(WM_IDS.secondEmployeeId);
    await drawer
      .getByRole("combobox", { name: /Assignment role/ })
      .selectOption("reviewer");
    await drawer.getByRole("combobox", { name: /Task/ }).selectOption(WM_IDS.taskId);
    await drawer.getByRole("button", { name: "Assign employee" }).click();
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("alert")).toHaveText(
      "This employee already holds that assignment.",
    );
    await drawer.getByRole("button", { name: "Cancel" }).click();
    await expect(drawer).toBeHidden();
  });

  await scenario.step("Revoke the assignment", async () => {
    await page.getByRole("button", { name: "Revoke" }).click();
    const dialog = page.getByRole("dialog", { name: "Revoke assignment" });
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("textbox", { name: /Revocation reason/ })
      .fill("Reassigned to the lift contractor.");
    await dialog.getByRole("button", { name: "Revoke assignment" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Assignment revoked." }),
    ).toBeVisible();
    await expect(page.getByText("No active assignments")).toBeVisible();
    expect(
      detailRequests(
        state,
        "POST",
        `/work-orders/${WM_IDS.orderId}/assignments/${WM_IDS.assignmentId}/revoke`,
      ),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/assignments/${WM_IDS.assignmentId}/revoke`,
      query: {},
      body: { reason: "Reassigned to the lift contractor." },
    });
  });
});

test("adds a task, updates it and removes it from the plan", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    status: "in_progress",
    tasks: [makeTask({ status: "open" })],
  });

  await scenario.step("Add a task to the work order", async () => {
    await page.getByRole("button", { name: "Add task" }).click();
    const drawer = page.getByRole("dialog", { name: "Add task" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("textbox", { name: /Task title/ }).fill("Replace corridor lamps");
    await drawer
      .getByRole("textbox", { name: /Description/ })
      .fill("Fit two replacement corridor light fittings.");
    await drawer.getByLabel(/Estimated hours/).fill("2");
    await drawer.getByRole("button", { name: "Add task" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Task added to this work order." }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Replace corridor lamps" }),
    ).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/tasks`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/tasks`,
      query: {},
      body: {
        title: "Replace corridor lamps",
        description: "Fit two replacement corridor light fittings.",
        estimated_hours: 2,
      },
    });
  });

  await scenario.step("Record actual hours and complete the new task", async () => {
    const group = page.getByRole("group", { name: "Replace corridor lamps" });
    await expect(group).toBeVisible();
    await page
      .getByRole("button", { name: "Change status for Replace corridor lamps" })
      .click();
    await page.getByRole("menuitem", { name: "In progress", exact: true }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Task moved to In progress." }),
    ).toBeVisible();
    const hours = page.getByLabel("Actual hours for Replace corridor lamps");
    await hours.fill("2.5");
    await group.getByRole("button", { name: "Save hours" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Task hours updated." }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Change status for Replace corridor lamps" })
      .click();
    await page.getByRole("menuitem", { name: "Completed", exact: true }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Task moved to Completed." }),
    ).toBeVisible();
    await expect(page.getByText("1 / 2 complete")).toBeVisible();
    expect(
      detailRequests(
        state,
        "PATCH",
        `/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.newTaskId}`,
      ).some((request) => request.body.status === "completed"),
    ).toBe(true);
    expect(
      detailRequests(
        state,
        "PATCH",
        `/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.newTaskId}`,
      ).some((request) => request.body.actual_hours === 2.5),
    ).toBe(true);
  });

  await scenario.step("Remove the task from the plan", async () => {
    await page
      .getByRole("button", { name: "Actions for Replace corridor lamps" })
      .click();
    await page.getByRole("menuitem", { name: /Remove task/ }).click();
    const dialog = page.getByRole("dialog", { name: "Remove Replace corridor lamps?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Remove task" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Task removed from this work order." }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Replace corridor lamps" }),
    ).toHaveCount(0);
    expect(
      detailRequests(
        state,
        "DELETE",
        `/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.newTaskId}`,
      ),
    ).toHaveLength(1);
  });
});

test("applies a planning template to the task plan", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    tasks: [],
    checklist_items: [],
  });

  await scenario.step("Apply the Site planning template", async () => {
    await page.getByRole("button", { name: "Apply template" }).click();
    const drawer = page.getByRole("dialog", { name: "Apply a planning template" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("combobox", { name: /Template/ })).toHaveValue(
      WM_IDS.templateId,
    );
    await expect(
      drawer.getByText("Standard response to a trapped lift or controller fault."),
    ).toBeVisible();
    await drawer.getByRole("button", { name: "Apply template" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Template applied to the task plan." }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Inspect lift controller" }),
    ).toBeVisible();
    await expect(page.getByText("Confirm lift is isolated")).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/apply-template`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/apply-template`,
      query: {},
      body: { template_id: WM_IDS.templateId },
    });
  });
});

test("adds and removes a task dependency", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    tasks: [
      makeTask({ status: "open" }),
      makeTask({
        id: WM_IDS.newTaskId,
        title: "Replace controller board",
        status: "open",
        position: 1,
      }),
    ],
  });

  await page
    .getByRole("button", { name: "More work-order actions" })
    .click();
  await page.getByRole("menuitem", { name: /Task dependencies/ }).click();
  const dependenciesDrawer = page.getByRole("dialog", {
    name: "Task dependencies",
  });
  await expect(dependenciesDrawer).toBeVisible();
  await dependenciesDrawer
    .getByRole("button", { name: "Add dependency" })
    .click();
  const drawer = page.getByRole("dialog", { name: "Add task dependency" });
  await expect(drawer).toBeVisible();

  await scenario.step("Add a soft dependency with lag", async () => {
    await expect(
      drawer.getByRole("combobox", { name: /Predecessor task/ }),
    ).toHaveValue(WM_IDS.taskId);
    await drawer
      .getByRole("combobox", { name: /Successor task/ })
      .selectOption(WM_IDS.newTaskId);
    await drawer.getByRole("combobox", { name: /Dependency kind/ }).selectOption("soft");
    await drawer
      .getByRole("combobox", { name: /Dependency type/ })
      .selectOption("start_to_start");
    await drawer.getByLabel(/Lag \(hours\)/).fill("2");
    await drawer.getByRole("button", { name: "Add dependency" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Dependency added." }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "More work-order actions" })
      .click();
    await page.getByRole("menuitem", { name: /Task dependencies/ }).click();
    await expect(dependenciesDrawer).toBeVisible();
    await expect(dependenciesDrawer.getByText("must start before")).toBeVisible();
    await expect(
      dependenciesDrawer.getByText("Start to start").first(),
    ).toBeVisible();
    await expect(dependenciesDrawer.getByText("+2h lag")).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/task-dependencies`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/task-dependencies`,
      query: {},
      body: {
        predecessor_task_id: WM_IDS.taskId,
        successor_task_id: WM_IDS.newTaskId,
        dependency_kind: "soft",
        dependency_type: "start_to_start",
        lag_hours: 2,
      },
    });
  });

  await scenario.step("Remove the dependency", async () => {
    await dependenciesDrawer
      .getByRole("button", { name: "Remove", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "Remove dependency?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Remove dependency" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Dependency removed." }),
    ).toBeVisible();
    await expect(
      dependenciesDrawer.getByText("No dependencies between tasks"),
    ).toBeVisible();
    expect(
      detailRequests(
        state,
        "DELETE",
        `/work-orders/${WM_IDS.orderId}/task-dependencies/${WM_IDS.newDependencyId}`,
      ),
    ).toHaveLength(1);
  });
});

test("reports and resolves a task blocker", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context);

  await scenario.step("Report a blocker", async () => {
    await page.getByRole("button", { name: "Report blocker" }).click();
    const drawer = page.getByRole("dialog", { name: "Report blocker" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("combobox", { name: /Blocker owner/ })).toHaveValue(
      WM_IDS.employeeId,
    );
    await drawer
      .getByRole("textbox", { name: /^Reason/ })
      .fill("Controller board unavailable");
    await drawer
      .getByRole("textbox", { name: /Required action/ })
      .fill("Confirm delivery date with the supplier");
    await drawer.getByLabel(/Escalation date/).fill("2027-01-05");
    await drawer.getByRole("button", { name: "Report blocker" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Blocker recorded." }),
    ).toBeVisible();
    await expect(page.getByText("Controller board unavailable").first()).toBeVisible();
    await expect(
      page.getByText(/Owner Maya Chen/).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Confirm delivery date with the supplier").first(),
    ).toBeVisible();
    expect(
      detailRequests(
        state,
        "POST",
        `/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.taskId}/blockers`,
      ),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.taskId}/blockers`,
      query: {},
      body: {
        reason: "Controller board unavailable",
        owner_site_employee_id: WM_IDS.employeeId,
        required_action: "Confirm delivery date with the supplier",
        escalation_date: "2027-01-05",
      },
    });
  });

  await scenario.step("Resolve the blocker", async () => {
    await page.getByRole("button", { name: "Resolve", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Resolve blocker" });
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("textbox", { name: /Resolution notes/ })
      .fill("Supplier confirmed delivery for tomorrow morning.");
    await dialog.getByRole("button", { name: "Resolve blocker" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Blocker resolved." }),
    ).toBeVisible();
    await expect(page.getByText("No active blockers")).toBeVisible();
    await expect(page.getByText("Resolved blockers (1)")).toBeVisible();
    expect(
      detailRequests(
        state,
        "POST",
        `/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.taskId}/blockers/${WM_IDS.newBlockerId}/resolve`,
      ),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.taskId}/blockers/${WM_IDS.newBlockerId}/resolve`,
      query: {},
      body: { resolution_notes: "Supplier confirmed delivery for tomorrow morning." },
    });
  });
});

test("adds, completes and removes a checklist item", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    checklist_items: [],
  });

  await scenario.step("Add a required checklist item", async () => {
    await page.getByRole("button", { name: "Add checklist item" }).click();
    const drawer = page.getByRole("dialog", { name: "Add checklist item" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("textbox", { name: /^Label/ }).fill("Confirm lift is isolated");
    await drawer
      .getByRole("combobox", { name: /Linked task/ })
      .selectOption(WM_IDS.taskId);
    await expect(
      drawer.getByRole("checkbox", { name: "Required for completion" }),
    ).toBeChecked();
    await drawer.getByRole("button", { name: "Add checklist item" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Checklist item added." }),
    ).toBeVisible();
    await expect(page.getByText("Confirm lift is isolated")).toBeVisible();
    await expect(page.getByText("Required", { exact: true })).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/checklist-items`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/checklist-items`,
      query: {},
      body: {
        label: "Confirm lift is isolated",
        task_id: WM_IDS.taskId,
        is_required: true,
      },
    });
  });

  await scenario.step("Complete the checklist item", async () => {
    const checkbox = page.getByRole("checkbox", {
      name: /Confirm lift is isolated/,
    });
    await checkbox.click();
    await expect(
      page.getByRole("status").filter({ hasText: "Checklist item completed." }),
    ).toBeVisible();
    await expect(checkbox).toBeChecked();
    expect(
      detailRequests(
        state,
        "PATCH",
        `/work-orders/${WM_IDS.orderId}/checklist-items/${WM_IDS.newChecklistItemId}`,
      ),
    ).toContainEqual({
      method: "PATCH",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/checklist-items/${WM_IDS.newChecklistItemId}`,
      query: {},
      body: { is_done: true },
    });
  });

  await scenario.step("Remove the checklist item", async () => {
    await page
      .getByRole("button", { name: "Remove checklist item Confirm lift is isolated" })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Remove \"Confirm lift is isolated\"?",
    });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Remove item" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Checklist item removed." }),
    ).toBeVisible();
    await expect(page.getByText("No checklist items yet")).toBeVisible();
    expect(
      detailRequests(
        state,
        "DELETE",
        `/work-orders/${WM_IDS.orderId}/checklist-items/${WM_IDS.newChecklistItemId}`,
      ),
    ).toHaveLength(1);
  });
});

test("starts, pauses and logs time against a task", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    status: "in_progress",
    review_status: "not_submitted",
    tasks: [makeTask({ status: "open" })],
  });

  await scenario.step("Start and pause the task timer", async () => {
    await page.getByRole("button", { name: "Start timer" }).click();
    await expect(
      page.getByRole("status").filter({
        hasText: "Timer started for Inspect lift controller.",
      }),
    ).toBeVisible();
    await expect(page.getByText("Timer running")).toBeVisible();
    await page
      .getByRole("button", { name: "Actions for Inspect lift controller" })
      .click();
    await page.getByRole("menuitem", { name: /Log time/ }).click();
    const runningDrawer = page.getByRole("dialog", { name: "Log time" });
    await expect(runningDrawer).toBeVisible();
    await runningDrawer.getByRole("button", { name: "Log time", exact: true }).click();
    await expect(runningDrawer.getByRole("alert")).toHaveText(
      "Pause the running time entry before logging manual time.",
    );
    await runningDrawer.getByRole("button", { name: "Cancel" }).click();
    await expect(runningDrawer).toBeHidden();
    await page.getByRole("button", { name: "Pause timer" }).click();
    await expect(
      page.getByRole("status").filter({
        hasText: "Timer paused for Inspect lift controller.",
      }),
    ).toBeVisible();
    await expect(page.getByText("Timer running")).toHaveCount(0);
    expect(
      detailRequests(
        state,
        "POST",
        `/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.taskId}/time-entries/start`,
      ),
    ).toHaveLength(1);
    expect(
      detailRequests(
        state,
        "POST",
        `/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.taskId}/time-entries/pause`,
      ),
    ).toHaveLength(1);
  });

  await scenario.step("Log manual time and review the Time and labour tab", async () => {
    await page
      .getByRole("button", { name: "Actions for Inspect lift controller" })
      .click();
    await page.getByRole("menuitem", { name: /Log time/ }).click();
    const drawer = page.getByRole("dialog", { name: "Log time" });
    await expect(drawer).toBeVisible();
    await drawer.getByLabel(/Started at/).fill("2026-12-29T10:00");
    const presets = drawer.getByRole("group", {
      name: "Log time duration presets",
    });
    await presets.getByRole("button", { name: "2 hours" }).click();
    await expect(drawer.getByLabel(/Ended at/)).toHaveValue("2026-12-29T12:00");
    await drawer.getByRole("textbox", { name: /Notes/ }).fill("Replaced controller fuse.");
    await drawer.getByRole("button", { name: "Log time", exact: true }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Time entry logged." }),
    ).toBeVisible();
    await page.getByRole("tab", { name: /Time & labour/ }).click();
    await expect(page.getByText("Time entries")).toBeVisible();
    await expect(page.getByText("2h 30m logged")).toBeVisible();
    await expect(page.getByText("Replaced controller fuse.")).toBeVisible();
    await expect(page.getByText("Running", { exact: true })).toHaveCount(0);
    const logRequest = detailRequests(
      state,
      "POST",
      `/work-orders/${WM_IDS.orderId}/tasks/${WM_IDS.taskId}/time-entries`,
    )[0];
    expect(logRequest.body.notes).toBe("Replaced controller fuse.");
    expect(typeof logRequest.body.started_at).toBe("string");
    expect(typeof logRequest.body.ended_at).toBe("string");
    expect(
      Date.parse(String(logRequest.body.ended_at)) -
        Date.parse(String(logRequest.body.started_at)),
    ).toBe(2 * 60 * 60 * 1000);
  });
});

test("allocates and removes planned labour", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, { status: "in_progress" });

  await scenario.step("Allocate planned labour to a task", async () => {
    await page.getByRole("tab", { name: /Time & labour/ }).click();
    await expect(
      page.getByRole("heading", { name: "Labour allocations", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Allocate labour" }).click();
    const drawer = page.getByRole("dialog", { name: "Allocate labour" });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("combobox", { name: /Site employee/ })).toHaveValue(
      WM_IDS.employeeId,
    );
    await drawer.getByRole("combobox", { name: /^Task/ }).selectOption(WM_IDS.taskId);
    await drawer.getByLabel(/Scheduled start/).fill("2026-12-29T09:00");
    const presets = drawer.getByRole("group", {
      name: "Allocation duration presets",
    });
    await presets.getByRole("button", { name: "2 hours" }).click();
    await expect(drawer.getByLabel(/Planned hours/)).toHaveValue("2");
    await expect(drawer.getByLabel(/Scheduled end/)).toHaveValue("2026-12-29T11:00");
    await drawer.getByRole("button", { name: "Allocate labour" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Labour allocation added." }),
    ).toBeVisible();
    await expect(page.getByText("Maya Chen", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("2h planned · Inspect lift controller")).toBeVisible();
    const allocationRequest = detailRequests(
      state,
      "POST",
      `/work-orders/${WM_IDS.orderId}/labour-allocations`,
    )[0];
    expect(allocationRequest.body.site_employee_id).toBe(WM_IDS.employeeId);
    expect(allocationRequest.body.task_id).toBe(WM_IDS.taskId);
    expect(allocationRequest.body.planned_hours).toBe(2);
    expect(
      Date.parse(String(allocationRequest.body.scheduled_end_at)) -
        Date.parse(String(allocationRequest.body.scheduled_start_at)),
    ).toBe(2 * 60 * 60 * 1000);
  });

  await scenario.step("Remove the labour allocation", async () => {
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Remove labour allocation?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Remove allocation" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Labour allocation removed." }),
    ).toBeVisible();
    await expect(page.getByText("No planned labour allocations")).toBeVisible();
    expect(
      detailRequests(
        state,
        "DELETE",
        `/work-orders/${WM_IDS.orderId}/labour-allocations/${WM_IDS.newAllocationId}`,
      ),
    ).toHaveLength(1);
  });
});

test("uploads, previews, downloads and removes an evidence attachment", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, { attachments: [] });

  await scenario.step("Upload an evidence photo", async () => {
    await page.getByRole("tab", { name: /Evidence/ }).click();
    await expect(page.getByText("No attachments yet")).toBeVisible();
    await page.getByRole("button", { name: "Upload attachment" }).click();
    const drawer = page.getByRole("dialog", { name: "Upload attachment" });
    await expect(drawer).toBeVisible();
    await drawer.getByLabel(/File/).setInputFiles({
      name: "lift-controller.png",
      mimeType: "image/png",
      buffer: SAMPLE_PNG,
    });
    await drawer.getByRole("button", { name: "Upload attachment" }).click();
    await expect(drawer).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Attachment uploaded." }),
    ).toBeVisible();
    await expect(page.getByText("lift-controller.png")).toBeVisible();
    await expect(page.getByText(/Photo · image\/png/)).toBeVisible();
    const upload = detailRequests(
      state,
      "POST",
      `/work-orders/${WM_IDS.orderId}/attachments`,
    )[0];
    expect(upload.body.file_name).toBe("lift-controller.png");
    expect(upload.body.kind).toBe("photo");
    expect(typeof upload.body.data_base64).toBe("string");
  });

  await scenario.step("Preview and download the attachment", async () => {
    await page.getByRole("button", { name: "Preview" }).click();
    const dialog = page.getByRole("dialog", { name: "lift-controller.png" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("img", { name: "lift-controller.png" })).toBeVisible();
    await dialog.getByRole("button", { name: "Close dialog" }).click();
    await expect(dialog).toBeHidden();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("lift-controller.png");
    expect(
      detailRequests(
        state,
        "GET",
        `/work-orders/${WM_IDS.orderId}/attachments/${WM_IDS.newAttachmentId}/thumbnail`,
      ),
    ).toHaveLength(1);
    expect(
      detailRequests(
        state,
        "GET",
        `/work-orders/${WM_IDS.orderId}/attachments/${WM_IDS.newAttachmentId}/content`,
      ),
    ).toHaveLength(1);
  });

  await scenario.step("Remove the attachment", async () => {
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Remove lift-controller.png?" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Remove attachment" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Attachment removed." }),
    ).toBeVisible();
    await expect(page.getByText("No attachments yet")).toBeVisible();
    expect(
      detailRequests(
        state,
        "DELETE",
        `/work-orders/${WM_IDS.orderId}/attachments/${WM_IDS.newAttachmentId}`,
      ),
    ).toHaveLength(1);
  });
});

test("posts a comment and shows activity history", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    activities: [],
    events: [],
  });

  await scenario.step("Post a comment on the work order", async () => {
    await page.getByRole("tab", { name: /Activity/ }).click();
    await expect(page.getByText("Activity and history")).toBeVisible();
    await expect(page.getByText("No activity yet")).toBeVisible();
    await page
      .getByRole("textbox", { name: /Add comment/ })
      .fill("Controller board ordered; engineer booked for tomorrow.");
    await page.getByRole("button", { name: "Post comment" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Comment added." }),
    ).toBeVisible();
    await expect(
      page.getByText("Controller board ordered; engineer booked for tomorrow."),
    ).toBeVisible();
    await expect(page.getByText(/Ada Okafor/)).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/comments`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/comments`,
      query: {},
      body: { message: "Controller board ordered; engineer booked for tomorrow." },
    });
  });
});

test("shows completion blockers while required work remains", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    status: "in_progress",
    tasks: [makeTask({ status: "in_progress" })],
    checklist_items: [makeChecklistItem({ is_done: false })],
  });

  await scenario.step("Confirm completion is blocked in the UI", async () => {
    await expect(page.getByText("Inspect lift controller").first()).toBeVisible();
    await expect(page.getByText("Confirm lift is isolated").first()).toBeVisible();
    const submit = page.getByRole("button", { name: "Submit completion" });
    await expect(submit).toBeVisible();
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveAttribute("title", /Completion is blocked/);
    expect(state.requests.some((request) => request.path.endsWith("/completion"))).toBe(
      false,
    );
  });
});

test("submits completion and requests changes", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    status: "in_progress",
    review_status: "not_submitted",
    tasks: [makeTask({ status: "completed" })],
    checklist_items: [],
  });

  await scenario.step("Submit completion for review", async () => {
    await page.getByRole("button", { name: "Submit completion" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Submit completion" });
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("textbox", { name: /Completion notes/ })
      .fill("Controller board replaced and lift safety circuit retested.");
    await dialog.getByRole("button", { name: "Submit for review" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Completion submitted for review." }),
    ).toBeVisible();
    await expect(page.getByText("Completion review")).toBeVisible();
    await expect(page.getByText("Awaiting review").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Approve completion" }).first(),
    ).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/completion`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/completion`,
      query: {},
      body: { notes: "Controller board replaced and lift safety circuit retested." },
    });
  });

  await scenario.step("Request changes from the completion review", async () => {
    await page.getByRole("button", { name: "Request changes" }).click();
    const dialog = page.getByRole("dialog", { name: "Request changes" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Request changes" }).click();
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("textbox", { name: /Review notes/ })
      .fill("Add a photo of the replaced controller board.");
    await dialog.getByRole("button", { name: "Request changes" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Changes requested." }),
    ).toBeVisible();
    await expect(
      page.getByText("Changes requested", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Add a photo of the replaced controller board.").first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Submit completion" }).first(),
    ).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/review`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/review`,
      query: {},
      body: {
        decision: "request_changes",
        notes: "Add a photo of the replaced controller board.",
      },
    });
  });
});

test("approves completion and closes the resolved work order", async ({
  context,
  page,
  scenario,
}) => {
  const { state } = await openOrder(page, context, {
    status: "in_progress",
    review_status: "pending",
    completion_submitted_at: "2026-12-29T11:00:00Z",
    completion_submitted_by_user_id: "user-e2e",
    completion_notes: "Controller board replaced and lift safety circuit retested.",
    tasks: [makeTask({ status: "completed" })],
    checklist_items: [],
  });

  await scenario.step("Approve the completion review", async () => {
    await page.getByRole("button", { name: "Approve completion" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Approve completion" });
    await expect(dialog).toBeVisible();
    await dialog
      .getByRole("textbox", { name: /Review notes/ })
      .fill("Verified on site by the duty manager.");
    await dialog.getByRole("button", { name: "Approve completion" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("status").filter({ hasText: "Completion approved." }),
    ).toBeVisible();
    await expect(page.getByText("Completion approved").first()).toBeVisible();
    await expect(page.getByText("Verified on site by the duty manager.").first()).toBeVisible();
    await expect(page.getByText("Resolved", { exact: true }).first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Close work order" }).first(),
    ).toBeVisible();
    expect(
      detailRequests(state, "POST", `/work-orders/${WM_IDS.orderId}/review`),
    ).toContainEqual({
      method: "POST",
      path: `/${plugin}/work-orders/${WM_IDS.orderId}/review`,
      query: {},
      body: {
        decision: "approve",
        notes: "Verified on site by the duty manager.",
      },
    });
  });

  await scenario.step("Close the resolved work order", async () => {
    await page.getByRole("button", { name: "Close work order" }).first().click();
    await expect(
      page.getByRole("status").filter({ hasText: "Work order closed." }),
    ).toBeVisible();
    await expect(page.getByText("Closed", { exact: true }).first()).toBeVisible();
    expect(
      detailRequests(state, "PATCH", `/work-orders/${WM_IDS.orderId}`).some(
        (request) => request.body.status === "closed",
      ),
    ).toBe(true);
  });
});
