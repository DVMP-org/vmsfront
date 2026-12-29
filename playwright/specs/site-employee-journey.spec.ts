import { expect, test } from "../fixtures/test";
import { setupSiteEmployeeJourney } from "../fixtures/site-employee-journey";
import { RoleJourneyPage } from "../pages/RoleJourneyPage";

test.describe("@canonical @site-employee site employee workflow journey", () => {
  test("Site employee completes assigned work, checkpoint operations and movement review", async ({
    context,
    page,
    scenario,
  }) => {
    const { api, tenant } = await setupSiteEmployeeJourney(context, page);
    const journey = new RoleJourneyPage(page);

    await scenario.step("enter the staff workspace from the tenant lobby", async () => {
      await journey.open(tenant, "/");
      await journey.expectUrl(/\/staff\/site-harbour\/?\?site_id=site-harbour\/?$/);
      await journey.expectHeading("Harbour Residences");
      const summary = page.getByRole("region", {
        name: "Staff workspace summary",
      });
      await expect(summary).toContainText("Nia Field");
      await expect(summary).toContainText("STAFF-042");
      await expect(summary).toContainText(
        "Security officer · Maintenance technician",
      );
      const tasks = page.getByRole("region", { name: "Choose a staff task" });
      await expect(tasks.getByRole("link", { name: "Assigned work" })).toBeVisible();
      await expect(
        tasks.getByRole("link", { name: "Checkpoint operations" }),
      ).toBeVisible();
      await expect(tasks.getByRole("link", { name: "Movement log" })).toBeVisible();
      const toggle = page.getByRole("button", { name: "Toggle navigation" });
      if (await toggle.isVisible()) await toggle.click();
      const drawer = page.getByRole("dialog", { name: "Staff workspace" });
      const navScope = (await drawer.isVisible()) ? drawer : page.locator("aside");
      await expect(
        navScope
          .getByRole("navigation", { name: "Staff workspace navigation" })
          .getByRole("link", { name: "Assigned work", exact: true }),
      ).toBeVisible();
      if (await drawer.isVisible()) {
        await drawer.getByRole("button", { name: "Close drawer" }).click();
      }
    });

    await scenario.step("start and resolve assigned maintenance work", async () => {
      await journey.navigate("Assigned work", "Staff workspace");
      await expect(
        page.getByRole("heading", { name: "Assigned work", level: 2 }),
      ).toBeVisible();
      await expect(
        page.locator('dl[aria-label="Assigned work summary"]'),
      ).toContainText("Waiting to start");
      await journey.expectText("Broken corridor light");
      await journey.expectText("Flat 2B · Electrical");
      await page.getByRole("button", { name: "Start work" }).click();
      await expect.poll(() => api.mutations).toContain("staff.maintenance.update");
      await journey.expectText("Maintenance request updated.");
      await expect(
        page.getByRole("button", { name: "Pause work" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Resolve", exact: true }).click();
      const resolveDialog = page.getByRole("dialog", {
        name: "Resolve maintenance request",
      });
      await resolveDialog
        .getByLabel("Resolution notes")
        .fill("Replaced the ballast and tested the corridor light.");
      await resolveDialog
        .getByRole("button", { name: "Save resolution" })
        .click();
      await expect(resolveDialog).toHaveCount(0);
      await expect.poll(() => api.mutations).toContain("staff.maintenance.update");
      await journey.expectText("Resolved");
    });

    await scenario.step("preview credentials and record a checkpoint passage", async () => {
      await journey.navigate("Checkpoint operations", "Staff workspace");
      await expect(
        page.getByRole("heading", { name: "Checkpoint operations", level: 2 }),
      ).toBeVisible();
      const readiness = page.getByRole("status", {
        name: "Checkpoint connection and readiness",
      });
      await expect(readiness).toContainText("Main Gate");
      await expect(readiness).toContainText("Nia Field");
      await expect(readiness).toContainText("Server connected");
      await expect(readiness).toContainText("Ready to scan");
      await expect(
        page.getByRole("heading", { name: "Check-in console" }),
      ).toBeVisible();

      const credential = page.getByRole("textbox", { name: "Credential" });
      const result = page.getByRole("region", { name: "Checkpoint result" });
      await credential.fill("EMP-STAFF-042");
      await expect(result).toContainText("Badge recognised");
      await expect(result).toContainText("Nia Field");

      await credential.fill("INV-2048");
      await expect(result).toContainText("Invitation recognised");
      await expect(result).toContainText("Maya Okafor");
      await page.getByRole("button", { name: "Check in", exact: true }).click();
      await expect.poll(() => api.mutations).toContain("checkpoint.passages.record");
      await expect(result).toContainText("Entry permitted");
      await expect(result).toContainText("Maya Okafor");
      await page.getByRole("button", { name: "Next person" }).click();
      await expect(result).toContainText("Awaiting credential");
    });

    await scenario.step("review the assigned checkpoint movement log", async () => {
      await journey.navigate("Movement log", "Staff workspace");
      await expect(
        page.getByRole("heading", { name: "Movement log", level: 3 }),
      ).toBeVisible();
      await journey.expectText("Assigned checkpoint only");
      await journey.expectText("Daniel Visitor");
      await journey.expectText("Nia Field");
      await Promise.all([
        page.waitForResponse(
          (response) =>
            response.url().includes("/staff/checkpoints/passages") &&
            response.request().method() === "GET",
        ),
        page.getByRole("button", { name: "Refresh" }).click(),
      ]);
      await journey.expectText("Maya Okafor");
    });

    await scenario.step("return to the lobby picker and reopen the staff workspace", async () => {
      await page.getByRole("link", { name: "All workspaces" }).first().click();
      await journey.expectUrl(/\/\/?\?lobby=1\/?$/);
      await journey.expectHeading("Workspaces");
      await journey.expectText("Site staff");
      await journey.expectText("Security officer · Maintenance technician");
      await page
        .getByRole("button", { name: "Open Harbour Residences workspace" })
        .click();
      await journey.expectUrl(/\/staff\/site-harbour\/?\?site_id=site-harbour\/?$/);
      await journey.expectHeading("Harbour Residences");
    });
  });

  test("Site employee without dedicated staffing sections gets the access overview", async ({
    context,
    page,
    scenario,
  }) => {
    const { tenant } = await setupSiteEmployeeJourney(context, page, {
      generic: true,
    });
    const journey = new RoleJourneyPage(page);

    await scenario.step("open the staff workspace and review access", async () => {
      await journey.open(tenant, "/?lobby=1");
      await journey.expectHeading("Workspaces");
      await journey.expectText("Site staff");
      await page
        .getByRole("button", { name: "Open Harbour Residences workspace" })
        .click();
      await journey.expectUrl(/\/staff\/site-harbour\/?\?site_id=site-harbour\/?$/);
      await journey.expectHeading("Harbour Residences");
      await journey.expectText("Operations associate");
      await expect(
        page.getByRole("heading", { name: "Access overview", level: 2 }),
      ).toBeVisible();
      await journey.expectText("operations_associate");
      await journey.expectText("Profile · Show");
      await journey.expectText("Visitors · List");
      const toggle = page.getByRole("button", { name: "Toggle navigation" });
      if (await toggle.isVisible()) await toggle.click();
      const drawer = page.getByRole("dialog", { name: "Staff workspace" });
      const navScope = (await drawer.isVisible()) ? drawer : page.locator("aside");
      const nav = navScope.getByRole("navigation", {
        name: "Staff workspace navigation",
      });
      await expect(nav.getByRole("link", { name: "Overview", exact: true })).toBeVisible();
      await expect(nav.getByRole("link", { name: "Access overview", exact: true })).toBeVisible();
      await expect(nav.getByRole("link", { name: "Assigned work", exact: true })).toHaveCount(0);
      await expect(nav.getByRole("link", { name: "Checkpoint operations", exact: true })).toHaveCount(0);
      if (await drawer.isVisible()) {
        await drawer.getByRole("button", { name: "Close drawer" }).click();
      }
    });

    await scenario.step("open the task chooser from overview", async () => {
      await journey.navigate("Overview", "Staff workspace");
      const tasks = page.getByRole("region", { name: "Choose a staff task" });
      await expect(tasks).toBeVisible();
      await tasks.getByRole("link", { name: "Access overview" }).click();
      await expect(
        page.getByRole("heading", { name: "Access overview", level: 2 }),
      ).toBeVisible();
    });
  });
});
