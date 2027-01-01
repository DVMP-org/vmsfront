import type { Page } from "@playwright/test";

import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

type StoredRecords = Record<string, Record<string, unknown>>;

function guidePreference(api: { userPreferences: Record<string, unknown> }) {
  return (api.userPreferences["workspace-guide.v1"] ?? {}) as StoredRecords;
}

async function openGuideFromShell(
  page: Page,
  kind: "site" | "organization",
) {
  if (test.info().project.name.startsWith("mobile")) {
    await page
      .getByRole("button", {
        name:
          kind === "site"
            ? "Toggle navigation"
            : "Open organization navigation",
      })
      .click();
  }
  await page.getByRole("button", { name: "Workspace guide" }).first().click();
}

async function openPageGuideFromShell(page: Page) {
  if (test.info().project.name.startsWith("mobile")) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }
  await page.getByRole("button", { name: "Page guide" }).first().click();
}

async function followModuleFromShell(page: Page, name: string) {
  if (test.info().project.name.startsWith("mobile")) {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }
  await page.locator("aside").getByRole("link", { name }).first().click();
}

test.describe("@canonical @workspace-guide workspace guide", () => {
  test("Site administrator steps through setup, capabilities and completion", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      workspaceGuidePending: true,
    });
    const tenant = await seedSession(context);

    await scenario.step("open the Site admin home", async () => {
      await page.goto(`${tenant}/admin`);
      const dialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Step 1 of 3")).toBeVisible();
      await expect(
        dialog.getByText(
          "Five quick steps, then you can run day-to-day operations.",
        ),
      ).toBeVisible();

      const placeStep = dialog
        .getByRole("listitem")
        .filter({ hasText: "Add buildings, units, rooms and shared areas" });
      await expect(placeStep).toContainText("Done");

      const currentStep = dialog
        .getByRole("listitem")
        .filter({ hasText: "Register residents, tenants and guests" });
      await expect(currentStep).toHaveAttribute("aria-current", "step");
      await expect(
        currentStep.getByRole("link", { name: /People & tenancies/ }),
      ).toHaveAttribute("href", "/admin/people/?site_id=site-harbour");
    });

    await scenario.step("review what the Site can do", async () => {
      const setupDialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await setupDialog
        .getByRole("button", { name: "See what this workspace can do" })
        .click();

      const dialog = page.getByRole("dialog", {
        name: "What you can do in Harbour Court",
      });
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByText("Enabled for this Mixed-use workspace."),
      ).toBeVisible();
      await expect(
        dialog.getByRole("heading", { name: "Overview" }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("link", { name: /Property management/ }),
      ).toHaveAttribute("href", "/admin/places/?site_id=site-harbour");
      await expect(
        dialog.getByText(
          "Available for Mixed-use but turned off: AI assistant.",
        ),
      ).toBeVisible();
    });

    await scenario.step("finish the guide and close it", async () => {
      const dialog = page.getByRole("dialog", {
        name: "What you can do in Harbour Court",
      });
      await dialog.getByRole("button", { name: "Next" }).click();

      const finalDialog = page.getByRole("dialog", {
        name: "You're set for now",
      });
      await expect(finalDialog).toBeVisible();
      await expect(
        page.getByText("4 of 5 setup steps complete for Harbour Court."),
      ).toBeVisible();
      await finalDialog.getByRole("button", { name: "Done" }).click();

      await expect
        .poll(() => guidePreference(api)["site:site-harbour"]?.completedAt)
        .toBeTruthy();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });

    await scenario.step("reopen the guide from the sidebar", async () => {
      await page.goto(`${tenant}/admin`);
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await openGuideFromShell(page, "site");
      await expect(
        page.getByRole("dialog", { name: "Set up Harbour Court" }),
      ).toBeVisible();
      await expect(page.getByText("Step 1 of 3")).toBeVisible();
    });
  });

  test("onboarding Next opens the real create form for the next setup item", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      workspaceGuidePending: true,
    });
    const tenant = await seedSession(context);

    await scenario.step("open the Site setup guide", async () => {
      await page.goto(`${tenant}/admin`);
      const dialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await expect(dialog).toBeVisible();
      const next = dialog.getByRole("link", { name: /Next/ });
      await expect(next).toHaveAttribute(
        "href",
        "/admin/people/?site_id=site-harbour",
      );
    });

    await scenario.step("follow onboarding Next into the create form", async () => {
      const dialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await dialog.getByRole("link", { name: /Next/ }).click();
      await expect(page).toHaveURL(/\/admin\/people\/?(?:\?[^#]*)?$/);

      const guide = page.getByRole("dialog", {
        name: /People & tenancies.*Enter occupant details/,
      });
      const modal = page.getByRole("dialog", {
        name: "Add a Party to a Place",
      });
      await expect(modal).toBeVisible();
      await expect(guide).toBeVisible();
      await expect(guide.getByText("Step 3 of 5")).toBeVisible();
      await expect(
        page.locator(
          '[data-overlay-root] [data-guide-target="overlay:form"]',
        ),
      ).toBeVisible();
      await expect(
        page.getByRole("dialog", { name: "Set up Harbour Court" }),
      ).toHaveCount(0);
    });

    await scenario.step("close the form from the guide save step", async () => {
      const formGuide = page.getByRole("dialog", {
        name: /People & tenancies.*Enter occupant details/,
      });
      await formGuide.getByRole("button", { name: /Next/ }).click();

      const saveGuide = page.getByRole("dialog", {
        name: /People & tenancies.*Save the party relationship/,
      });
      await expect(saveGuide).toBeVisible();
      await expect(saveGuide.getByText("Step 4 of 5")).toBeVisible();

      await saveGuide.getByRole("button", { name: /Next/ }).click();
      await expect(
        page.getByRole("dialog", { name: "Add a Party to a Place" }),
      ).toHaveCount(0);

      const manageGuide = page.getByRole("dialog", {
        name: /People & tenancies.*Work with existing people/,
      });
      await expect(manageGuide).toBeVisible();
      await expect(manageGuide.getByText("Step 5 of 5")).toBeVisible();
    });
  });

  test("lease setup operation opens the draft lease flow and closes on save step Next", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      workspaceGuidePending: true,
      useCase: "residential",
    });
    const tenant = await seedSession(context, { useCase: "residential" });

    await scenario.step("open the residential Site setup guide", async () => {
      await page.goto(`${tenant}/admin`);
      const dialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole("link", {
          name: /Draft leases and occupancy agreements/,
        }),
      ).toBeVisible();
    });

    await scenario.step("open the draft lease form from the setup operation", async () => {
      const setup = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await setup
        .getByRole("link", {
          name: /Draft leases and occupancy agreements/,
        })
        .click();
      await expect(page).toHaveURL(
        /\/admin\/residential\/leases\/?(?:\?[^#]*)?$/,
      );

      const guide = page.getByRole("dialog", {
        name: /Residential leases.*Enter the agreement terms/,
      });
      await expect(guide).toBeVisible();
      await expect(guide.getByText("Step 3 of 5")).toBeVisible();
      await expect(
        page.getByRole("dialog", { name: "Draft a lease" }),
      ).toBeVisible();
    });

    await scenario.step("close the draft lease form from the save step", async () => {
      const formGuide = page.getByRole("dialog", {
        name: /Residential leases.*Enter the agreement terms/,
      });
      await formGuide.getByRole("button", { name: /Next/ }).click();

      const saveGuide = page.getByRole("dialog", {
        name: /Residential leases.*Save the agreement/,
      });
      await expect(saveGuide).toBeVisible();
      await expect(saveGuide.getByText("Step 4 of 5")).toBeVisible();

      await saveGuide.getByRole("button", { name: /Next/ }).click();
      await expect(
        page.getByRole("dialog", { name: "Draft a lease" }),
      ).toHaveCount(0);

      const manageGuide = page.getByRole("dialog", {
        name: /Residential leases.*Work with existing agreements/,
      });
      await expect(manageGuide).toBeVisible();
      await expect(manageGuide.getByText("Step 5 of 5")).toBeVisible();
    });
  });

  test("module page guide opens on module click and walks the Places page", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      workspaceGuidePending: true,
    });
    const tenant = await seedSession(context);

    await scenario.step("follow the Properties module into its page guide", async () => {
      await page.goto(`${tenant}/admin`);
      const setupDialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await expect(setupDialog).toBeVisible();
      await setupDialog.getByRole("button", { name: "Skip setup" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await followModuleFromShell(page, "Buildings & spaces");
      await expect(page).toHaveURL(/\/admin\/places\/?(?:\?[^#]*)?$/);

      const guide = page.getByRole("dialog", {
        name: /Start with the mixed-use property list/,
      });
      await expect(guide).toBeVisible();
      await expect(guide.getByText("Step 1 of 5")).toBeVisible();
      await expect(page.locator("[data-guide-spotlight]")).toBeVisible();
      await expect(
        page.locator('[data-guide-target="page:header"]'),
      ).toBeVisible();
    });

    await scenario.step("walk to the create action", async () => {
      const firstStep = page.getByRole("dialog", {
        name: /Start with the mixed-use property list/,
      });
      await firstStep.getByRole("button", { name: /Next/ }).click();

      const createStep = page.getByRole("dialog", {
        name: /Add a building, unit, room or shared area/,
      });
      await expect(createStep).toBeVisible();
      await expect(createStep.getByText("Step 2 of 5")).toBeVisible();
      await expect(
        page.locator('[data-guide-target="page:primary-action"]'),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Add Place" }),
      ).toBeVisible();
    });

    await scenario.step("open the create modal from the guide step", async () => {
      const createStep = page.getByRole("dialog", {
        name: /Add a building, unit, room or shared area/,
      });
      await createStep.getByRole("button", { name: /Next/ }).click();

      const formStep = page.getByRole("dialog", {
        name: /Enter the Place details/,
      });
      await expect(formStep).toBeVisible();
      await expect(formStep.getByText("Step 3 of 5")).toBeVisible();
      await expect(
        page.getByRole("dialog", { name: "Add a Place" }),
      ).toBeVisible();
      await expect(
        page.locator(
          '[data-overlay-root] [data-guide-target="overlay:form"]',
        ),
      ).toBeVisible();
    });

    await scenario.step("fill the guided form and reach the save step", async () => {
      const formStep = page.getByRole("dialog", {
        name: /Enter the Place details/,
      });
      const modal = page.getByRole("dialog", { name: "Add a Place" });
      await modal.getByLabel("Place name").fill("Guided Place");
      await modal.getByLabel("Address", { exact: true }).fill("14 Guide Way");
      await formStep.getByRole("button", { name: /Next/ }).click();

      const saveStep = page.getByRole("dialog", { name: /Save the Place/ });
      await expect(saveStep).toBeVisible();
      await expect(saveStep.getByText("Step 4 of 5")).toBeVisible();
      await expect(
        page.locator(
          '[data-overlay-root] button[type="submit"]',
        ),
      ).toBeVisible();
      await expect(
        modal.getByRole("button", { name: "Add Place" }),
      ).toBeEnabled();
    });

    await scenario.step("save the Place from the guided form", async () => {
      const modal = page.getByRole("dialog", { name: "Add a Place" });
      await modal.getByRole("button", { name: "Add Place" }).click();
      await expect(modal).toHaveCount(0);
      await expect(
        page.getByRole("dialog", { name: /Save the Place/ }),
      ).toBeVisible();
      await expect(
        page
          .getByRole("region", { name: "Site place inventory" })
          .getByRole("link", { name: "Guided Place" }),
      ).toBeVisible();
    });

    await scenario.step("finish the guide after saving the Place", async () => {
      const saveStep = page.getByRole("dialog", { name: /Save the Place/ });
      await saveStep.getByRole("button", { name: /Next/ }).click();
      const manageStep = page.getByRole("dialog", {
        name: /Work with existing properties/,
      });
      await expect(manageStep).toBeVisible();
      await expect(manageStep.getByText("Step 5 of 5")).toBeVisible();
      await expect(
        page.locator('[data-guide-target="page:content"]'),
      ).toBeVisible();

      await manageStep.getByRole("button", { name: "Done" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect
        .poll(
          () =>
            guidePreference(api)["site:site-harbour:module:properties"]
              ?.completedAt,
        )
        .toBeTruthy();
    });

    await scenario.step("reopen the page guide from the sidebar and dismiss it", async () => {
      await page.goto(`${tenant}/admin/places`);
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await openPageGuideFromShell(page);
      const guide = page.getByRole("dialog", {
        name: /Start with the mixed-use property list/,
      });
      await expect(guide).toBeVisible();
      await expect(guide.getByText("Step 1 of 5")).toBeVisible();
      await guide.getByRole("button", { name: "Close guide" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect
        .poll(
          () => guidePreference(api)["site:site-harbour:module:properties"],
        )
        .toMatchObject({
          completedAt: expect.any(String),
          dismissedAt: expect.any(String),
          lastStep: 0,
        });
    });
  });

  test("Hospitality setup guide follows the room operations playbook", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      workspaceGuidePending: true,
      useCase: "hospitality",
    });
    const tenant = await seedSession(context, { useCase: "hospitality" });

    await scenario.step("open the hospitality Site guide", async () => {
      await page.goto(`${tenant}/admin`);
      const dialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Step 1 of 3")).toBeVisible();
      await expect(
        dialog.getByText(
          "Set up room categories and rooms, bookings and guests, guest access, guest billing, housekeeping and maintenance.",
        ),
      ).toBeVisible();

      const roomsStep = dialog
        .getByRole("listitem")
        .filter({ hasText: "Create room categories and rooms" });
      await expect(roomsStep).toContainText("Done");

      const guestsStep = dialog
        .getByRole("listitem")
        .filter({ hasText: "Register guests and take the first booking" });
      await expect(guestsStep).toHaveAttribute("aria-current", "step");
      await expect(
        guestsStep.getByRole("link", { name: /^Bookings$/ }),
      ).toHaveAttribute("href", "/admin/bookings/?site_id=site-harbour");

      await expect(
        dialog.getByRole("heading", {
          name: "Then run day-to-day operations",
        }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("link", { name: /Prepare rooms with housekeeping/ }),
      ).toBeVisible();
      await expect(
        dialog.getByRole("link", { name: /Handle guest service requests/ }),
      ).toBeVisible();
    });

    await scenario.step("open the booking guide from the hospitality checklist", async () => {
      const dialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await dialog
        .getByRole("link", { name: /^Bookings$/ })
        .click();
      await expect(page).toHaveURL(/\/admin\/bookings\/?(?:\?[^#]*)?$/);

      const guide = page.getByRole("dialog", {
        name: /Bookings & reservations.*Fill in the guest and stay details/,
      });
      await expect(guide).toBeVisible();
      await expect(guide.getByText("Step 3 of 5")).toBeVisible();
      await expect(
        page.getByRole("dialog", { name: "New booking" }),
      ).toBeVisible();
      await expect(
        page.locator(
          '[data-overlay-root] [data-guide-target="overlay:form"]',
        ),
      ).toBeVisible();
      await expect
        .poll(() => guidePreference(api)["site:site-harbour"])
        .toMatchObject({
          dismissedAt: expect.any(String),
          lastStep: 0,
        });
    });
  });

  test("setup guide destination opens that module's page guide", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      workspaceGuidePending: true,
    });
    const tenant = await seedSession(context);

    await scenario.step("review the capabilities from the setup wizard", async () => {
      await page.goto(`${tenant}/admin`);
      const setupDialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await expect(setupDialog).toBeVisible();
      await setupDialog
        .getByRole("button", { name: "See what this workspace can do" })
        .click();

      const capabilities = page.getByRole("dialog", {
        name: "What you can do in Harbour Court",
      });
      await expect(capabilities).toBeVisible();
      await expect(
        capabilities.getByRole("link", { name: /Property management/ }),
      ).toHaveAttribute("href", "/admin/places/?site_id=site-harbour");
    });

    await scenario.step("open the module page and see its guide", async () => {
      const capabilities = page.getByRole("dialog", {
        name: "What you can do in Harbour Court",
      });
      await capabilities
        .getByRole("link", { name: /Property management/ })
        .click();

      await expect(page).toHaveURL(/\/admin\/places\/?(?:\?[^#]*)?$/);
      const guide = page.getByRole("dialog", {
        name: /Start with the mixed-use property list/,
      });
      await expect(guide).toBeVisible();
      await expect(guide.getByText("Step 1 of 5")).toBeVisible();
      await expect(page.locator("[data-guide-spotlight]")).toBeVisible();
      await expect
        .poll(() => guidePreference(api)["site:site-harbour"]?.lastStep)
        .toBe(1);
    });

    await scenario.step("skip the guide and save dismissal", async () => {
      const guide = page.getByRole("dialog", {
        name: /Start with the mixed-use property list/,
      });
      await guide.getByRole("button", { name: "Skip guide" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect
        .poll(
          () =>
            guidePreference(api)["site:site-harbour:module:properties"],
        )
        .toMatchObject({
          dismissedAt: expect.any(String),
          lastStep: 0,
        });
    });
  });

  test("skipping the Site guide keeps the current step for the next opening", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      workspaceGuidePending: true,
    });
    const tenant = await seedSession(context);

    await scenario.step("open the guide and skip from capabilities", async () => {
      await page.goto(`${tenant}/admin`);
      const setupDialog = page.getByRole("dialog", {
        name: "Set up Harbour Court",
      });
      await expect(setupDialog).toBeVisible();
      await setupDialog
        .getByRole("button", { name: "See what this workspace can do" })
        .click();
      const capabilitiesDialog = page.getByRole("dialog", {
        name: "What you can do in Harbour Court",
      });
      await capabilitiesDialog
        .getByRole("button", { name: "Skip guide" })
        .click();

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect
        .poll(() => guidePreference(api)["site:site-harbour"]?.lastStep)
        .toBe(1);
      await expect
        .poll(() => guidePreference(api)["site:site-harbour"]?.dismissedAt)
        .toBeTruthy();
    });

    await scenario.step("resume from the sidebar at the saved step", async () => {
      await page.goto(`${tenant}/admin`);
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await openGuideFromShell(page, "site");
      await expect(
        page.getByRole("dialog", {
          name: "What you can do in Harbour Court",
        }),
      ).toBeVisible();
      await expect(page.getByText("Step 2 of 3")).toBeVisible();

      await page.getByRole("button", { name: "Close guide" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect
        .poll(() => guidePreference(api)["site:site-harbour"]?.lastStep)
        .toBe(1);
    });
  });

  test("Organization administrator reviews setup and organization capabilities", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      role: "admin",
      workspaceGuidePending: true,
    });
    const tenant = await seedSession(context);

    await scenario.step("open the organization home", async () => {
      await page.goto(`${tenant}/organization`);
      const dialog = page.getByRole("dialog", {
        name: "Set up Harbour Operations",
      });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Step 1 of 3")).toBeVisible();
      await expect(
        dialog.getByText(
          "Six quick steps, then you can run day-to-day operations.",
        ),
      ).toBeVisible();

      const currentStep = dialog
        .getByRole("listitem")
        .filter({ hasText: "Onboard an occupant" });
      await expect(currentStep).toHaveAttribute("aria-current", "step");
      await expect(
        currentStep.getByRole("link", { name: /Open Sites/ }),
      ).toHaveAttribute("href", "/organization/sites/");
    });

    await scenario.step("review organization capabilities", async () => {
      const setupDialog = page.getByRole("dialog", {
        name: "Set up Harbour Operations",
      });
      await setupDialog.getByRole("button", { name: "Next" }).click();

      const dialog = page.getByRole("dialog", {
        name: "What you can do in Harbour Operations",
      });
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByRole("heading", { name: "Operations", exact: true }),
      ).toBeVisible();
      await expect(
        dialog.getByText("Sites, buildings and units"),
      ).toBeVisible();
      await expect(dialog.getByText("People directory")).toBeVisible();
    });

    await scenario.step("complete and reopen from the organization shell", async () => {
      const dialog = page.getByRole("dialog", {
        name: "What you can do in Harbour Operations",
      });
      await dialog.getByRole("button", { name: "Next" }).click();
      await expect(
        page.getByRole("dialog", { name: "You're set for now" }),
      ).toBeVisible();
      await expect(
        page.getByText("4 of 6 setup steps complete for Harbour Operations."),
      ).toBeVisible();
      await page.getByRole("button", { name: "Done" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect
        .poll(() => guidePreference(api)["organization:harbour"]?.completedAt)
        .toBeTruthy();

      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await openGuideFromShell(page, "organization");
      await expect(
        page.getByRole("dialog", { name: "Set up Harbour Operations" }),
      ).toBeVisible();
    });
  });
});
