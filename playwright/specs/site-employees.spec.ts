import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

const selectedSite = { id: "site-harbour", name: "Harbour Court" };

test.describe("@canonical Site employees", () => {
  test("admin registers a security employee in the Site register", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
    });
    const tenant = await seedSession(context, {
      useCase: "residential",
      selectedSite,
    });

    await page.goto(`${tenant}/admin/employees?site_id=site-harbour`);
    await expect(
      page.getByRole("heading", { name: "Site employees" }),
    ).toBeVisible();
    await expect(
      page.getByText("Gate Guard").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText(/Security officer/).filter({ visible: true }).first(),
    ).toBeVisible();

    await scenario.step("review the employee form", async () => {
      await page.getByRole("button", { name: "Add employee" }).click();
      const drawer = page.getByRole("dialog", { name: "Add Site employee" });
      await expect(drawer).toBeVisible();
      await drawer.getByLabel("Full name").fill("Night Guard");
      await drawer.getByLabel(/^Email/).fill("night.guard@example.test");
      await drawer.getByLabel("Employee number").fill("SEC-002");
      await drawer
        .getByRole("checkbox", { name: "Security officer" })
        .check();
    });
    await scenario.step("add a security employee with a role", async () => {
      const drawer = page.getByRole("dialog", { name: "Add Site employee" });
      await drawer.getByRole("button", { name: "Add employee" }).click();
    });

    await expect(
      page.getByText("Night Guard").filter({ visible: true }).first(),
    ).toBeVisible();
    expect(api.mutations).toContain("employee.create");
  });

  test("admin assigns an active security employee to a gate", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
    });
    const tenant = await seedSession(context, {
      useCase: "residential",
      selectedSite,
    });

    await page.goto(`${tenant}/admin/gates?site_id=site-harbour`);
    await expect(
      page.getByRole("heading", { name: "Gates", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: "Assign checkpoint operators to Main Gate",
      })
      .click();

    const dialog = page.getByRole("dialog", {
      name: /Assign checkpoint employees/,
    });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Security officer/)).toBeVisible();

    await scenario.step("review eligible security employees", async () => {
      await dialog.getByRole("checkbox", { name: /Gate Guard/ }).check();
    });
    await scenario.step("assign the security employee", async () => {
      await dialog.getByRole("button", { name: "Save assignments" }).click();
    });

    await expect(dialog).not.toBeVisible();
    await expect(
      page.getByText("Gate Guard").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("1 employee").filter({ visible: true }).first(),
    ).toBeVisible();
    expect(api.mutations).toContain("checkpoint.operators.set");
  });

  test("staff workspace shows assigned work and the checkpoint console", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
    });
    const tenant = await seedSession(context, {
      useCase: "residential",
      selectedSite,
    });

    await page.goto(`${tenant}/staff/site-harbour?site_id=site-harbour`);
    await expect(
      page.getByRole("heading", { name: "Harbour Court" }),
    ).toBeVisible();
    await expect(
      page.getByText(/Security officer/).filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Assigned work" }),
    ).toBeVisible();
    await expect(page.getByText("Corridor light failure")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Checkpoint operations" }),
    ).toBeVisible();
    await expect(page.getByText("Main Gate").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Movement log" }),
    ).toBeVisible();
    await expect(page.getByText("Assigned checkpoint only")).toBeVisible();

    await scenario.step("review assigned staff workspace", async () => {
      await expect(
        page.getByRole("button", { name: "Start work" }),
      ).toBeVisible();
    });
    await scenario.step("start assigned maintenance work", async () => {
      await page.getByRole("button", { name: "Start work" }).click();
      await expect(page.getByText("In progress").first()).toBeVisible();
    });
    expect(api.mutations).toContain("staff.maintenance.update");
  });

  test("admin issues and suspends a Site employee badge", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
    });
    const tenant = await seedSession(context, {
      useCase: "residential",
      selectedSite,
    });

    await page.goto(`${tenant}/admin/employees?site_id=site-harbour`);
    await page
      .getByRole("button", { name: "Badges" })
      .filter({ visible: true })
      .first()
      .click();
    const dialog = page.getByRole("dialog", {
      name: /Checkpoint badge for/i,
    });
    await expect(dialog).toBeVisible();

    await scenario.step("issue a checkpoint badge", async () => {
      await dialog.getByLabel("Label").fill("Main gate badge");
      await dialog.getByRole("button", { name: "Issue badge" }).click();
      await expect(dialog.getByText("New badge shown once")).toBeVisible();
    });
    await scenario.step("suspend the issued badge", async () => {
      await dialog.getByRole("button", { name: "Suspend" }).click();
      await expect(dialog.getByText("Suspended").first()).toBeVisible();
    });

    expect(api.mutations).toContain("employee.badge.issue");
    expect(api.mutations).toContain("employee.badge.suspend");
  });

  test("a new employee role gets a generic access workspace", async ({
    context,
    page,
    scenario,
  }) => {
    const conciergeRole = {
      id: "role-employee-concierge",
      name: "Concierge",
      code: "concierge",
      description: "Coordinates visitor reception without a dedicated work area",
      audience: "employee",
      domain: "hospitality",
      maintenance_categories: [],
      permissions: ["visitors.list", "visit_authorizations.show"],
      permissions_parsed: ["visitors.list", "visit_authorizations.show"],
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };
    const conciergeEmployee = {
      id: "employee-concierge",
      organization_id: "org-harbour",
      site_id: selectedSite.id,
      employee_number: "CON-001",
      status: "active",
      started_at: "2026-01-01T00:00:00Z",
      ended_at: null,
      roles: [conciergeRole],
      effective_permissions: conciergeRole.permissions,
      maintenance_categories: [],
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      user: {
        id: "user-concierge",
        first_name: "Casey",
        last_name: "Concierge",
        name: "Casey Concierge",
        email: "concierge@example.test",
        is_active: true,
      },
    };
    await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
      employees: [conciergeEmployee],
      siteRoles: [conciergeRole],
    });
    const tenant = await seedSession(context, {
      useCase: "residential",
      selectedSite,
    });

    await page.goto(`${tenant}/staff/site-harbour?site_id=site-harbour`);
    await expect(
      page.getByRole("heading", { name: "Harbour Court" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Access overview" }),
    ).toBeVisible();
    await expect(page.getByText("Concierge").first()).toBeVisible();
    await expect(page.getByText("Visitors").first()).toBeVisible();
    await expect(page.getByText("Visit authorizations").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Checkpoint console" }),
    ).toHaveCount(0);

    await scenario.step("review the generic employee access page", async () => {
      await expect(page.getByText("Effective permissions")).toBeVisible();
    });
  });
});
