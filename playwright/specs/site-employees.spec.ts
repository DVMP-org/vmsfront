import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

const selectedSite = { id: "site-harbour", name: "Harbour Court" };

test.describe("@canonical Site employees", () => {
  async function expectStaffNavigation(
    page: Page,
    { links, absent = [] }: { links: string[]; absent?: string[] },
  ) {
    const toggle = page.getByRole("button", { name: "Toggle navigation" });
    const mobile = await toggle.isVisible();
    if (mobile) await toggle.click();
    const navigation = page.getByRole("navigation", {
      name: "Staff workspace navigation",
    });
    await expect(navigation).toBeVisible();
    for (const name of links) {
      await expect(
        navigation.getByRole("link", { name, exact: true }),
      ).toBeVisible();
    }
    for (const name of absent) {
      await expect(
        navigation.getByRole("link", { name, exact: true }),
      ).toHaveCount(0);
    }
    if (mobile) {
      await page.getByRole("button", { name: "Close drawer" }).click();
      await expect(navigation).toHaveCount(0);
    }
  }

  async function navigateStaffSection(page: Page, label: string) {
    const toggle = page.getByRole("button", { name: "Toggle navigation" });
    if (await toggle.isVisible()) await toggle.click();
    await page
      .getByRole("navigation", { name: "Staff workspace navigation" })
      .getByRole("link", { name: label, exact: true })
      .click();
  }

  test("admin registers a security employee in the Site register", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
      employeeCredentials: [
        {
          id: "employee-badge-expired-e2e",
          site_employee_id: "employee-e2e",
          credential_type: "badge_qr",
          label: "Expired guard badge",
          status: "active",
          issued_at: "2026-10-01T12:00:00Z",
          expires_at: "2026-12-01T12:00:00Z",
          suspended_at: null,
          revoked_at: null,
          last_used_at: null,
          credential: "EMP-EXPIRED-E2E",
        },
      ],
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
      page
        .getByText(/Security officer/)
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    await expect(
      page.locator('dl[aria-label="Priority workforce signals"]'),
    ).toBeVisible();
    const expiredAlert = page.getByText("Expired employee badges · 1");
    await expiredAlert.scrollIntoViewIfNeeded();
    await expect(expiredAlert).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Review" }).first(),
    ).toHaveAttribute("href", /\/admin\/employees\/?\?site_id=site-harbour/);

    await scenario.step("review the employee form", async () => {
      await page.getByRole("button", { name: "Add employee" }).click();
      const drawer = page.getByRole("dialog", { name: "Add employee" });
      await expect(drawer).toBeVisible();
      await drawer.getByLabel("Full name").fill("Night Guard");
      await drawer.getByLabel(/^Email/).fill("night.guard@example.test");
      await drawer.getByLabel("Employee number").fill("SEC-002");
      await drawer.getByRole("checkbox", { name: "Security officer" }).check();
    });
    await scenario.step("add a security employee with a role", async () => {
      const drawer = page.getByRole("dialog", { name: "Add employee" });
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
      name: /Assign employees to/,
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
    await expectStaffNavigation(page, {
      links: [
        "Overview",
        "Assigned work",
        "Checkpoint operations",
        "Movement log",
      ],
    });
    await expect(
      page
        .getByText(/Security officer/)
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Choose a staff task" }),
    ).toBeVisible();
    await navigateStaffSection(page, "Assigned work");
    await expect(
      page.getByRole("heading", { name: "Assigned work" }),
    ).toBeVisible();
    await expect(page.getByText("Corridor light failure")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Last 5 scans" }),
    ).toHaveCount(0);
    await navigateStaffSection(page, "Checkpoint operations");
    await expect(
      page.getByRole("heading", { name: "Checkpoint operations" }),
    ).toBeVisible();
    await expect(page.getByText("Main Gate").first()).toBeVisible();
    await navigateStaffSection(page, "Movement log");
    await expect(
      page.getByRole("heading", { name: "Movement log" }),
    ).toBeVisible();
    await expect(page.getByText("Assigned checkpoint only")).toBeVisible();

    await navigateStaffSection(page, "Assigned work");
    await scenario.step("review assigned staff workspace", async () => {
      await expect(
        page.getByRole("button", { name: "Start work" }),
      ).toBeVisible();
    });
    await scenario.step("start assigned maintenance work", async () => {
      await page.getByRole("button", { name: "Start work" }).click();
      await expect(page.getByText("In progress").first()).toBeVisible();
      await expect(
        page.locator("#staff-work").getByText("Maintenance request updated."),
      ).toBeVisible();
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
      name: /Employee badge for/i,
    });
    await expect(dialog).toBeVisible();

    await scenario.step("issue a checkpoint badge", async () => {
      await dialog.getByLabel("Label").fill("Main gate badge");
      await dialog.getByRole("button", { name: "Issue badge" }).click();
      await expect(dialog.getByText("Copy this secret now")).toBeVisible();
      await expect(
        dialog.getByRole("button", { name: "Print badge" }),
      ).toBeVisible();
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
      description:
        "Coordinates visitor reception without a dedicated work area",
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
    await expectStaffNavigation(page, {
      links: ["Overview", "Access overview"],
      absent: ["Assigned work", "Checkpoint operations", "Movement log"],
    });
    await expect(
      page.getByRole("heading", { name: "Access overview" }),
    ).toBeVisible();
    await expect(
      page.getByText("Concierge").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Visitors").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Visit authorizations").filter({ visible: true }).first(),
    ).toBeVisible();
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
    await navigateStaffSection(page, "Checkpoint operations");
    await expect(
      page.getByRole("heading", { name: "Check-in console" }),
    ).toBeVisible();

    await scenario.step("review the recognised employee badge", async () => {
      await page.getByLabel("Credential").fill("EMP-AAAA-BBBB-CCCCCC");
      await expect(page.getByText("Badge recognised")).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Gate Guard" }),
      ).toBeVisible();
      await expect(page.getByText(/This visitor/)).toHaveCount(0);
    });
    await scenario.step("check in the Site employee", async () => {
      await page.getByRole("button", { name: "Check in" }).click();
      const result = page.getByLabel("Checkpoint result");
      await expect(result.getByText("Entry permitted")).toBeVisible();
      await expect(result.getByText(/site_employee · badge_qr/)).toBeVisible();
      await expect(result.getByText(/check in is available/i)).toHaveCount(0);
      await expect(result.getByText(/Access decision recorded/)).toBeVisible();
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
        .getByRole("combobox", { name: "Site section" })
        .selectOption("credentials");
      await expect(
        page.getByRole("textbox", { name: "Employee badge prefix" }),
      ).toHaveValue("EMP");
      await expect(
        page.getByText("Example: EMP-ABCD-EFGH-JKLMNP"),
      ).toBeVisible();
    });
  });

  type EmployeeRoleFixture = {
    id: string;
    name: string;
    code: string;
    domain: string;
    maintenanceCategories?: string[];
    permissions: string[];
  };

  function employeeRole({
    id,
    name,
    code,
    domain,
    maintenanceCategories = [],
    permissions,
  }: EmployeeRoleFixture) {
    return {
      id,
      name,
      code,
      description: `${name} employee role`,
      audience: "employee",
      domain,
      maintenance_categories: maintenanceCategories,
      permissions,
      permissions_parsed: permissions,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    };
  }

  function employeeFixture({
    key,
    name,
    employeeNumber,
    roles,
  }: {
    key: string;
    name: string;
    employeeNumber: string;
    roles: Record<string, unknown>[];
  }) {
    const [firstName, ...lastNameParts] = name.split(" ");
    return {
      id: `employee-${key}`,
      organization_id: "org-harbour",
      site_id: selectedSite.id,
      employee_number: employeeNumber,
      status: "active",
      started_at: "2026-01-01T00:00:00Z",
      ended_at: null,
      roles,
      effective_permissions: Array.from(
        new Set(roles.flatMap((role) => role.permissions as string[])),
      ),
      maintenance_categories: Array.from(
        new Set(
          roles.flatMap((role) => role.maintenance_categories as string[]),
        ),
      ),
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      user: {
        id: `user-${key}`,
        first_name: firstName,
        last_name: lastNameParts.join(" "),
        name,
        email: `${key}@example.test`,
        phone: null,
        address: null,
        location: null,
        is_active: true,
        email_verified_at: "2026-01-01T00:00:00Z",
        avatar_url: null,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    };
  }

  function maintenanceWork({
    id,
    employee,
    category,
    title,
    description,
    status = "assigned",
  }: {
    id: string;
    employee: Record<string, unknown>;
    category: string;
    title: string;
    description: string;
    status?: string;
  }) {
    const employeeUser = employee.user as Record<string, unknown>;
    return {
      id,
      site_id: selectedSite.id,
      place: { id: "place-harbour", name: "Harbour Court · Block A" },
      domain: "residential",
      request_type: "request",
      category,
      title,
      description,
      priority: "high",
      status,
      assigned_to_employee: {
        id: employee.id,
        user_id: employeeUser.id,
        display_name: employeeUser.name,
        email: employeeUser.email,
        avatar_url: null,
        employee_number: employee.employee_number,
      },
      reported_by: null,
      created_by_site_admin: null,
      contractor: null,
      approval_status: "not_required",
      scheduled_for: null,
      due_at: "2026-12-21T09:00:00Z",
      resolved_at: null,
      closed_at: null,
      resolution_notes: null,
      cost_estimate: null,
      actual_cost: null,
      currency: "NGN",
      requires_access_authorization: false,
      affects_room_availability: false,
      expense_allocation_required: false,
      created_at: "2026-12-20T09:00:00Z",
      updated_at: "2026-12-20T09:00:00Z",
      attachment_count: 0,
      attachment_thumbnail: null,
      activities: [],
    };
  }

  function passageFixture({
    id,
    personName,
    gateId,
    gateName,
    direction,
    occurredAt,
    subjectType = "site_employee",
  }: {
    id: string;
    personName: string;
    gateId: string;
    gateName: string;
    direction: "entry" | "exit";
    occurredAt: string;
    subjectType?: string;
  }) {
    return {
      id,
      subject_type: subjectType,
      subject_site_employee_id:
        subjectType === "site_employee" ? "employee-e2e" : null,
      person_name: personName,
      gate_id: gateId,
      gate_name: gateName,
      direction,
      outcome: "allowed",
      reason_code: "authorization_valid",
      credential_type: "badge_qr",
      credential_reference: "badge_qr",
      occurred_at: occurredAt,
      created_at: occurredAt,
    };
  }

  const securityPermissions = [
    "visitors.list",
    "visitors.show",
    "visit_authorizations.list",
    "visit_authorizations.show",
    "checkpoint_events.list",
    "checkpoint_events.show",
    "checkpoint_events.record",
  ];
  const maintenancePermissions = [
    "maintenance_work.list",
    "maintenance_work.show",
    "maintenance_work.update",
    "maintenance_work.resolve",
  ];

  const securityOfficerRole = employeeRole({
    id: "role-employee-security-officer",
    name: "Security officer",
    code: "security_officer",
    domain: "security",
    permissions: securityPermissions,
  });
  const securitySupervisorRole = employeeRole({
    id: "role-employee-security-supervisor",
    name: "Security supervisor",
    code: "security_supervisor",
    domain: "security",
    permissions: [...securityPermissions, "checkpoint_events.override"],
  });
  const maintenanceRole = employeeRole({
    id: "role-employee-maintenance",
    name: "Maintenance technician",
    code: "maintenance_technician",
    domain: "maintenance",
    maintenanceCategories: ["electrical", "plumbing", "hvac"],
    permissions: maintenancePermissions,
  });
  const cleanerRole = employeeRole({
    id: "role-employee-cleaner",
    name: "Cleaner",
    code: "cleaner",
    domain: "cleaning",
    maintenanceCategories: ["cleaning", "housekeeping", "common_area"],
    permissions: maintenancePermissions,
  });
  const conciergeRole = employeeRole({
    id: "role-employee-concierge",
    name: "Concierge",
    code: "concierge",
    domain: "hospitality",
    permissions: ["visitors.list", "visit_authorizations.show"],
  });

  const securityEmployee = employeeFixture({
    key: "security-officer",
    name: "Gate Guard",
    employeeNumber: "SEC-001",
    roles: [securityOfficerRole],
  });
  const supervisorEmployee = employeeFixture({
    key: "security-supervisor",
    name: "Ada Okafor",
    employeeNumber: "SEC-010",
    roles: [securitySupervisorRole],
  });
  const maintenanceEmployee = employeeFixture({
    key: "maintenance-technician",
    name: "Tunde Adeyemi",
    employeeNumber: "MNT-001",
    roles: [maintenanceRole],
  });
  const cleanerEmployee = employeeFixture({
    key: "cleaner",
    name: "Ngozi Eze",
    employeeNumber: "CLN-001",
    roles: [cleanerRole],
  });
  const conciergeEmployee = employeeFixture({
    key: "concierge",
    name: "Casey Concierge",
    employeeNumber: "CON-001",
    roles: [conciergeRole],
  });

  const securityPassages = [
    passageFixture({
      id: "movement-security-entry",
      personName: "Gate Guard",
      gateId: "gate-e2e",
      gateName: "Main Gate",
      direction: "entry",
      occurredAt: "2026-12-20T08:00:00Z",
    }),
    passageFixture({
      id: "movement-security-exit",
      personName: "Gate Guard",
      gateId: "gate-e2e",
      gateName: "Main Gate",
      direction: "exit",
      occurredAt: "2026-12-20T16:00:00Z",
    }),
  ];
  const allSitePassages = [
    ...securityPassages,
    passageFixture({
      id: "movement-visitor-entry",
      personName: "Maya Okafor",
      gateId: "gate-north",
      gateName: "North Gate",
      direction: "entry",
      occurredAt: "2026-12-20T12:30:00Z",
      subjectType: "visitor",
    }),
  ];

  const staffPersonas = [
    {
      key: "security-officer",
      label: "Security officer",
      employee: securityEmployee,
      employeeName: "Gate Guard",
      roles: [securityOfficerRole],
      maintenance: [] as Record<string, unknown>[],
      passages: securityPassages,
      movementLogScope: "assigned_gate" as const,
      expected: {
        checkpoint: true,
        maintenance: false,
        access: false,
        scope: "Assigned checkpoint only",
      },
    },
    {
      key: "security-supervisor",
      label: "Security supervisor",
      employee: supervisorEmployee,
      employeeName: "Ada Okafor",
      roles: [securitySupervisorRole],
      maintenance: [] as Record<string, unknown>[],
      passages: allSitePassages,
      movementLogScope: "all_site" as const,
      expected: {
        checkpoint: true,
        maintenance: false,
        access: false,
        scope: "All Site checkpoints",
      },
    },
    {
      key: "maintenance-technician",
      label: "Maintenance technician",
      employee: maintenanceEmployee,
      employeeName: "Tunde Adeyemi",
      roles: [maintenanceRole],
      maintenance: [
        maintenanceWork({
          id: "maintenance-mnt-electrical",
          employee: maintenanceEmployee,
          category: "electrical",
          title: "Corridor light failure",
          description: "The second-floor corridor light is not working.",
        }),
        maintenanceWork({
          id: "maintenance-mnt-plumbing",
          employee: maintenanceEmployee,
          category: "plumbing",
          title: "Leaking riser valve",
          description: "Water is dripping from the riser valve in Block A.",
          status: "in_progress",
        }),
      ],
      passages: [] as Record<string, unknown>[],
      movementLogScope: "assigned_gate" as const,
      expected: {
        checkpoint: false,
        maintenance: true,
        access: false,
        workTitle: "Corridor light failure",
      },
    },
    {
      key: "cleaner",
      label: "Cleaner",
      employee: cleanerEmployee,
      employeeName: "Ngozi Eze",
      roles: [cleanerRole],
      maintenance: [
        maintenanceWork({
          id: "maintenance-cleaning",
          employee: cleanerEmployee,
          category: "cleaning",
          title: "Stairwell deep clean",
          description: "Deep clean the stairwell and landings.",
        }),
      ],
      passages: [] as Record<string, unknown>[],
      movementLogScope: "assigned_gate" as const,
      expected: {
        checkpoint: false,
        maintenance: true,
        access: false,
        workTitle: "Stairwell deep clean",
        categories: "Cleaning, Housekeeping, Common area",
      },
    },
    {
      key: "concierge",
      label: "Concierge",
      employee: conciergeEmployee,
      employeeName: "Casey Concierge",
      roles: [conciergeRole],
      maintenance: [] as Record<string, unknown>[],
      passages: [] as Record<string, unknown>[],
      movementLogScope: "assigned_gate" as const,
      expected: {
        checkpoint: false,
        maintenance: false,
        access: true,
      },
    },
  ];

  test("admin imports Site employees from a CSV in the background", async ({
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
    await page.getByRole("button", { name: "Import employees" }).click();
    const drawer = page.getByRole("dialog", {
      name: /Import employees/i,
    });
    await expect(drawer).toBeVisible();

    const csv =
      "name,email,phone,employee_number,roles,status\n" +
      "Ada Spark,ada.import@example.test,,E-201,Maintenance technician,active\n" +
      "Bad Role,bad.import@example.test,,E-202,Unknown role,active\n";

    await scenario.step("review the employee import form", async () => {
      await expect(drawer.getByText("Employee CSV template")).toBeVisible();
      await drawer.getByLabel("Employee CSV file").setInputFiles({
        name: "employees.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(csv),
      });
      await expect(
        drawer.getByText(/Ready to import employees.csv/),
      ).toBeVisible();
    });
    await scenario.step("queue and review the import result", async () => {
      await drawer.getByRole("button", { name: "Start import" }).click();
      await expect(drawer.getByText(/1 imported, 1 failed/i)).toBeVisible();
      await expect(drawer.getByText(/Unknown employee role/i)).toBeVisible();
    });
    await scenario.step("list recent employee imports", async () => {
      await drawer.getByRole("button", { name: "Import another file" }).click();
      await expect(drawer.getByText("Recent imports")).toBeVisible();
      await expect(
        drawer.getByRole("button", { name: /employees.csv/ }),
      ).toBeVisible();
    });
    await scenario.step("review the import from recent history", async () => {
      const recent = drawer.getByRole("button", { name: /employees.csv/ });
      await recent.click();
      await expect(drawer.getByText(/1 imported, 1 failed/i)).toBeVisible();
    });

    expect(api.mutations).toContain("employee.import");
  });

  test("admin reviews the Site employee action hub and activity", async ({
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
      page.getByRole("heading", { name: "Workforce overview" }),
    ).toBeVisible();
    await scenario.step("open the employee detail hub", async () => {
      await page
        .getByRole("link", { name: "Gate Guard" })
        .filter({ visible: true })
        .first()
        .click();
      await expect(
        page.getByRole("heading", { name: "Gate Guard" }),
      ).toBeVisible();
    });
    await scenario.step(
      "review the employee profile and activity",
      async () => {
        await expect(page.getByText("Employment details")).toBeVisible();
        await expect(page.getByText("Activity timeline")).toBeVisible();
        await expect(page.getByText("Created")).toBeVisible();
        await expect(page.getByText("Employee badges")).toBeVisible();
      },
    );
    await scenario.step("resend employee onboarding", async () => {
      await page
        .getByRole("button", { name: "Resend onboarding email" })
        .click();
      await expect(page.getByText("Onboarding resent")).toBeVisible();
    });
    expect(api.mutations).toContain("employee.onboarding.resend");
  });

  for (const persona of staffPersonas) {
    test(`${persona.label} staff dashboard shows its role-specific interface`, async ({
      context,
      page,
      scenario,
    }) => {
      await installCanonicalApi(page, {
        role: "admin",
        useCase: "residential",
        employees: [persona.employee],
        siteRoles: persona.roles,
        maintenanceRequests: persona.maintenance,
        staffPassages: persona.passages,
        staffMovementLogScope: persona.movementLogScope,
      });
      const tenant = await seedSession(context, {
        useCase: "residential",
        selectedSite,
      });

      await page.goto(`${tenant}/staff/site-harbour?site_id=site-harbour`);
      await expect(
        page.getByRole("heading", { name: "Harbour Court" }),
      ).toBeVisible();
      const expectedLinks = [
        "Overview",
        ...(persona.expected.checkpoint
          ? ["Checkpoint operations", "Movement log"]
          : []),
        ...(persona.expected.maintenance ? ["Assigned work"] : []),
        ...(persona.expected.access ? ["Access overview"] : []),
      ];
      const absentLinks = [
        ...(!persona.expected.checkpoint
          ? ["Checkpoint operations", "Movement log"]
          : []),
        ...(!persona.expected.maintenance ? ["Assigned work"] : []),
        ...(!persona.expected.access ? ["Access overview"] : []),
      ];
      await expectStaffNavigation(page, {
        links: expectedLinks,
        absent: absentLinks,
      });

      if (persona.expected.maintenance && persona.expected.checkpoint) {
        await expect(
          page.getByRole("heading", { name: "Choose a staff task" }),
        ).toBeVisible();
        await navigateStaffSection(page, "Assigned work");
      }

      if (persona.expected.checkpoint) {
        if (persona.expected.maintenance) {
          await navigateStaffSection(page, "Checkpoint operations");
        }
        await expect(
          page.getByRole("heading", { name: "Checkpoint operations" }),
        ).toBeVisible();
        await expect(page.getByText("Main Gate").first()).toBeVisible();
        await navigateStaffSection(page, "Movement log");
        await expect(
          page.getByRole("heading", { name: "Movement log" }),
        ).toBeVisible();
        await expect(
          page
            .getByText(persona.expected.scope!)
            .filter({ visible: true })
            .first(),
        ).toBeVisible();
        await expect(
          page.getByRole("heading", { name: "Assigned work" }),
        ).toHaveCount(0);
      } else {
        await expect(
          page.getByRole("heading", { name: "Checkpoint operations" }),
        ).toHaveCount(0);
      }

      if (persona.expected.maintenance) {
        if (persona.expected.checkpoint) {
          await navigateStaffSection(page, "Assigned work");
        }
        await expect(
          page.getByRole("heading", { name: "Assigned work" }),
        ).toBeVisible();
        await expect(page.getByText(persona.expected.workTitle!)).toBeVisible();
        await expect(
          page.locator('dl[aria-label="Assigned work summary"]'),
        ).toBeVisible();
        if (persona.expected.categories) {
          await expect(
            page.getByText(persona.expected.categories),
          ).toBeVisible();
        }
      } else {
        await expect(
          page.getByRole("heading", { name: "Assigned work" }),
        ).toHaveCount(0);
      }

      if (persona.expected.access) {
        await expect(
          page.getByRole("heading", { name: "Access overview" }),
        ).toBeVisible();
        await expect(page.getByText("Effective permissions")).toBeVisible();
      }

      await scenario.step(
        `review the ${persona.label.toLowerCase()} dashboard`,
        async () => {
          await expect(
            page
              .getByText(persona.employeeName)
              .filter({ visible: true })
              .first(),
          ).toBeVisible();
        },
      );
    });
  }
});
