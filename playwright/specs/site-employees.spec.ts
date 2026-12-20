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
      page.getByRole("navigation", { name: "Staff workspace navigation" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Assigned work" }),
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
      page.getByRole("link", { name: "Access overview" }),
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

  test("staff checkpoint console checks in a Site employee badge", async ({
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

    await scenario.step("review the recognised employee badge", async () => {
      await page.getByLabel("Credential").fill("EMP-AAAA-BBBB-CCCCCC");
      await expect(page.getByText("Badge recognised")).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Gate Guard" }),
      ).toBeVisible();
    });
    await scenario.step("check in the Site employee", async () => {
      await page.getByRole("button", { name: "Check in" }).click();
      const result = page.getByLabel("Checkpoint result");
      await expect(result.getByText("Entry permitted")).toBeVisible();
      await expect(result.getByText(/site_employee · badge_qr/)).toBeVisible();
    });

    expect(api.mutations).toContain("checkpoint.passages.record");
  });

  test("admin reviews Site employee presence and movement filters", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
    });
    const tenant = await seedSession(context, {
      useCase: "residential",
      selectedSite,
    });

    await page.route("**/admin/access-events**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const data = path.endsWith("/presence")
        ? {
            items: [
              {
                subject_type: "site_employee",
                site_employee_id: "employee-e2e",
                person_name: "Gate Guard",
                place_id: "place-harbour",
                place_name: "Harbour Court",
                gate_id: "gate-e2e",
                gate_name: "Main Gate",
                state: "checked_in",
                since: "2026-12-20T08:00:00Z",
              },
            ],
            total: 1,
          }
        : {
            items: [
              {
                id: "movement-employee-e2e",
                subject_type: "site_employee",
                subject_site_employee_id: "employee-e2e",
                person_name: "Gate Guard",
                place_id: "place-harbour",
                place_name: "Harbour Court",
                gate_id: "gate-e2e",
                gate_name: "Main Gate",
                direction: "entry",
                outcome: "allowed",
                reason_code: "authorization_valid",
                state_before: "not_checked_in",
                state_after: "checked_in",
                credential_type: "badge_qr",
                credential_reference: "badge_qr",
                occurred_at: "2026-12-20T08:00:00Z",
                created_at: "2026-12-20T08:00:01Z",
              },
            ],
            page: 1,
            page_size: 20,
            total: 1,
            total_pages: 1,
          };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data }),
      });
    });

    await page.goto(`${tenant}/admin/passages?site_id=site-harbour`);
    await expect(
      page.getByRole("heading", { name: "Movement logs" }),
    ).toBeVisible();
    await expect(page.getByRole("table")).toContainText("Gate Guard");

    await scenario.step("review Site employee presence", async () => {
      const presence = page.getByRole("region", {
        name: "Currently on site",
      });
      await expect(presence).toContainText("Gate Guard");
      await expect(presence).toContainText("Site employee");
    });
    await scenario.step("filter movement logs to Site employees", async () => {
      await page
        .getByRole("combobox", { name: "Person type" })
        .selectOption("site_employee");
      await expect(
        page.getByRole("button", {
          name: "Remove Person: Site employee filter",
        }),
      ).toBeVisible();
    });
  });

  test("admin reviews the Site employee badge prefix", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
    });
    const tenant = await seedSession(context, {
      useCase: "residential",
      selectedSite,
    });

    await page.goto(`${tenant}/admin/site/configuration`);
    await expect(
      page.getByRole("heading", { name: "Harbour Court" }),
    ).toBeVisible();

    await scenario.step("review the credential prefixes", async () => {
      await page
        .getByRole("tablist", { name: "Site configuration sections" })
        .getByRole("tab", { name: "Credential prefixes" })
        .click();
      await expect(
        page.getByRole("textbox", { name: "Employee badge prefix" }),
      ).toHaveValue("EMP");
      await expect(
        page.getByText("Example: EMP-ABCD-EFGH-JKLMNP"),
      ).toBeVisible();
    });
  });
});
