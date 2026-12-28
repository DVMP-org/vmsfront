import { expect, test } from "../fixtures/test";
import { setupOrganizationJourney } from "../fixtures/organization-journey";
import { DomainJourneyPage } from "../pages/DomainJourneyPage";

test.describe("@canonical @organization organization workflow journey", () => {
  test("Organization administrator completes the organization journey across every surface", async ({
    context,
    page,
    scenario,
  }) => {
    const { tenant, state } = await setupOrganizationJourney(context, page);
    const journey = new DomainJourneyPage(page);

    await scenario.step("open the organization home", async () => {
      await page.goto(`${tenant}/organization`);
      await expect(
        page.getByRole("heading", { name: "Harbour Operations", level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Portfolio summary" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Activation" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Sites", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Portfolio pulse" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Harbour Residences" }).first(),
      ).toBeVisible();
    });

    await scenario.step("create and search organization Sites", async () => {
      await page.goto(`${tenant}/organization/sites`);
      await expect(
        page.getByRole("heading", { name: "Sites", exact: true }),
      ).toBeVisible();
      await journey.expectText("Harbour Residences");
      await journey.expectText("Harbour Hotel");

      const search = page.getByRole("searchbox", { name: "Search Sites" });
      await search.fill("Hotel");
      await expect(page.getByText("1 of 4 Sites")).toBeVisible();
      await search.fill("");

      await page.getByRole("button", { name: "Create Site" }).first().click();
      const drawer = page.getByRole("dialog", { name: "Create Site" });
      await drawer.getByLabel("Site name").fill("Marina Annex");
      await drawer.getByLabel("Operating type").selectOption("mixed_use");
      await drawer.getByLabel("Manager email").fill("annex@example.test");
      await drawer
        .getByLabel("Address", { exact: true })
        .fill("12 Marina Road");
      await drawer
        .getByRole("option", { name: /12 Marina Road/ })
        .click();
      await drawer.getByRole("button", { name: "Create Site" }).click();
      await expect(drawer).toHaveCount(0);
      await journey.expectText("Marina Annex created");
      await journey.expectText("Marina Annex");
      expect(state.mutations).toContain("organization.site.create");
    });

    await scenario.step("review, edit and move a Site", async () => {
      await page.goto(`${tenant}/organization/sites/site-harbour`);
      await expect(
        page.getByRole("heading", { name: "Harbour Residences", level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Site summary" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Child Sites" }),
      ).toBeVisible();
      await journey.expectText("Harbour Offices");

      await page.goto(`${tenant}/organization/sites/site-hotel/edit`);
      await expect(
        page.getByRole("heading", { name: "Edit Harbour Hotel", level: 1 }),
      ).toBeVisible();
      await page.getByLabel("Site name").fill("Harbour Grand Hotel");
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(
        page.getByRole("heading", { name: "Harbour Grand Hotel", level: 1 }),
      ).toBeVisible();
      expect(state.mutations).toContain("organization.site.update");

      await page.goto(`${tenant}/organization/sites/site-tower/move`);
      await expect(
        page.getByRole("heading", { name: "Move Harbour Offices", level: 1 }),
      ).toBeVisible();
      await page.getByLabel("Parent Site").selectOption("");
      await page.getByRole("button", { name: "Move Site" }).click();
      await expect(
        page.getByRole("heading", { name: "Harbour Offices", level: 1 }),
      ).toBeVisible();
      expect(state.mutations).toContain("organization.site.move");
    });

    await scenario.step("manage organization Site managers", async () => {
      await page.goto(`${tenant}/organization/managers`);
      await expect(
        page.getByRole("heading", { name: "Site managers", level: 1 }),
      ).toBeVisible();
      await journey.expectRegister(
        "Organization Site managers",
        "Ada Okafor",
      );
      await journey.expectRegister(
        "Organization Site managers",
        "Harbour Residences",
      );

      await page.getByRole("button", { name: "Add manager" }).click();
      const drawer = page.getByRole("dialog", { name: "Add Site manager" });
      await drawer
        .getByLabel("Site")
        .selectOption({ label: "Harbour Grand Hotel" });
      await drawer.getByLabel("Full name").fill("Nadia Manager");
      await drawer
        .getByLabel("Email address")
        .fill("nadia.manager@example.test");
      await drawer.getByRole("button", { name: "Add manager" }).click();
      await expect(drawer).toHaveCount(0);
      await journey.expectRegister(
        "Organization Site managers",
        "Nadia Manager",
      );
      expect(state.mutations).toContain("organization.manager.create");
    });

    await scenario.step("review Site managers and roles workspace", async () => {
      await page.goto(`${tenant}/admin/managers`);
      await expect(
        page.getByRole("heading", { name: "Managers", level: 1 }),
      ).toBeVisible();
      await journey.expectRegister("Site managers", "Ada Okafor");

      await page.goto(`${tenant}/organization/administrators`);
      await expect(
        page.getByRole("heading", { name: "Members & Roles", level: 1 }),
      ).toBeVisible();
      await journey.expectRegister(
        "Organization administrators",
        "Ada Okafor",
      );

      await page.getByRole("tab", { name: "Roles" }).click();
      await journey.expectRegister(
        "Organization roles",
        "Organization owner",
      );
      await page.getByRole("tab", { name: "Administrators" }).click();

      await page.getByRole("button", { name: "Add administrator" }).click();
      const modal = page.getByRole("dialog", {
        name: "Add organization administrator",
      });
      await modal.getByLabel("First name").fill("Nora");
      await modal.getByLabel("Last name").fill("Admin");
      await modal.getByLabel("Work email").fill("nora.admin@example.test");
      await modal.getByLabel("Confirm email").fill("nora.admin@example.test");
      await modal
        .getByLabel("Role")
        .selectOption({ label: "Organization operations" });
      await modal.getByRole("button", { name: "Add administrator" }).click();
      await expect(modal).toHaveCount(0);
      await journey.expectRegister(
        "Organization administrators",
        "Nora Admin",
      );
      expect(state.mutations).toContain("admin.create");
    });

    await scenario.step("update organization settings and review sections", async () => {
      await page.goto(`${tenant}/organization/settings`);
      await expect(
        page.getByRole("heading", { name: "Organization settings", level: 1 }),
      ).toBeVisible();
      await expect(page.getByLabel("Organization URL")).toHaveValue("harbour");
      await page
        .getByLabel("Description")
        .fill("Portfolio operations across residences, offices and hotel.");
      await page.getByRole("button", { name: "Save organization" }).click();
      await expect(page.getByText("Organization saved.")).toBeVisible();
      expect(state.mutations).toContain("organization.update");

      await page.goto(`${tenant}/organization/settings/branding`);
      await expect(
        page.getByRole("heading", { name: "Brand and theme", level: 1 }),
      ).toBeVisible();
      const mobileSections = page.locator("summary", {
        hasText: "Settings section:",
      });
      if (await mobileSections.isVisible()) await mobileSections.click();
      await expect(
        page.getByRole("link", { name: "Email templates" }).filter({ visible: true }),
      ).toBeVisible();

      await page.goto(`${tenant}/organization/settings/templates`);
      await expect(
        page.getByRole("heading", { name: "Email templates", level: 1 }),
      ).toBeVisible();

      await page.goto(`${tenant}/organization/settings/notifications`);
      await expect(
        page.getByRole("heading", { name: "Notification policies", level: 1 }),
      ).toBeVisible();

      await page.goto(`${tenant}/organization/settings/subscription`);
      await expect(
        page.getByRole("heading", {
          name: "Subscription and billing",
          level: 1,
        }),
      ).toBeVisible();
    });

    await scenario.step("create an organization policy standard", async () => {
      await page.goto(`${tenant}/organization/policies`);
      await expect(
        page.getByRole("heading", { name: "Policies & standards", level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Policy overview" }),
      ).toBeVisible();
      await journey.expectText("Estate operations standard");

      await page.getByRole("tab", { name: "Policy standards" }).click();
      await page.getByRole("button", { name: "New standard" }).click();
      const drawer = page.getByRole("dialog", { name: "New policy standard" });
      await drawer
        .getByLabel("Name")
        .fill("Harbour operations baseline");
      await drawer
        .getByLabel("Description")
        .fill("Shared operating defaults for every building type.");
      await drawer.getByRole("checkbox", { name: "Residential" }).check();
      await drawer.getByRole("checkbox", { name: "Commercial" }).check();
      await drawer.getByRole("button", { name: "Create standard" }).click();
      await expect(drawer).toHaveCount(0);
      await expect(
        page.getByText("Harbour operations baseline", { exact: true }),
      ).toBeVisible();
      expect(state.mutations).toContain("organization.policy.template.create");
    });

    await scenario.step("review plugins and provider integrations", async () => {
      await page.goto(`${tenant}/organization/plugins`);
      await expect(
        page.getByRole("heading", { name: "Plugins", level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByRole("tab", { name: /Installed/ }),
      ).toBeVisible();
      await journey.expectText("Work Management");
      await page.getByRole("tab", { name: /Catalogue/ }).click();
      await journey.expectText("Electricity");

      await page.goto(`${tenant}/organization/integrations`);
      await expect(
        page.getByRole("heading", { name: "Integrations", level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Integration summary" }),
      ).toBeVisible();
      await journey.expectText("Paystack");

      await page.goto(
        `${tenant}/organization/integrations/integration-payments`,
      );
      await expect(page.getByText("Credentials Configuration")).toBeVisible();
      await expect(
        page.getByRole("heading", { level: 1 }).filter({ hasText: /Paystack/i }),
      ).toBeVisible();
    });

    await scenario.step("review organization knowledge documents", async () => {
      await page.goto(`${tenant}/organization/knowledge`);
      await expect(
        page.getByRole("heading", {
          name: "Knowledge documents",
          level: 1,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "AI assistant usage" }),
      ).toBeVisible();
      await expect(page.getByLabel("Document file")).toBeVisible();
    });
  });

  test("Organization member sees the administration boundary without management controls", async ({
    context,
    page,
  }) => {
    const { tenant } = await setupOrganizationJourney(context, page, "member");

    await page.goto(`${tenant}/organization`);
    await expect(
      page.getByRole("heading", {
        name: "Organization management is restricted",
        level: 1,
      }),
    ).toBeVisible();
    await expect(
      page.getByText(/Only organization owners and explicitly delegated administrators/),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create Site" }),
    ).toHaveCount(0);

    await page.goto(`${tenant}/organization/administrators`);
    await expect(
      page.getByRole("heading", {
        name: "Organization management is restricted",
        level: 1,
      }),
    ).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  });
});
