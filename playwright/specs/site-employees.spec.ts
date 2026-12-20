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
      page.getByRole("heading", { name: "Checkpoint console" }),
    ).toBeVisible();
    await expect(page.getByText("Main Gate").first()).toBeVisible();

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
});
