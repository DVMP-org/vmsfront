import { expect, test } from "../fixtures/test";
import { setupDomainJourney } from "../fixtures/domain-journey";
import { DomainJourneyPage } from "../pages/DomainJourneyPage";

test.describe("@canonical @residential residential workflow journey", () => {
  test("Site administrator completes the residential journey across every surface", async ({
    context,
    page,
    scenario,
  }) => {
    const { tenant, state, api } = await setupDomainJourney(
      context,
      page,
      "residential",
    );
    const journey = new DomainJourneyPage(page);

    await scenario.step("open the residential overview", async () => {
      await journey.openAdmin(tenant);
      await journey.expectHeading("Overview");
      await expect(
        page.getByRole("region", { name: "Residential operating summary" }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Pending households" }),
      ).toContainText("Tunde Balogun");
      await expect(
        page.getByRole("heading", { name: "Occupancy breakdown" }),
      ).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Unit activity", exact: true }),
      ).toBeVisible();
    });

    await scenario.step("create a unit from the directory", async () => {
      await journey.navigate("Residencies");
      await journey.expectHeading("Units");
      await journey.expectText("Flat 2B");
      await page.getByRole("button", { name: "Add unit" }).click();
      const dialog = page.getByRole("dialog", {
        name: "Add a residential unit",
      });
      await dialog.getByLabel("Unit name").fill("Flat 5C");
      await dialog.getByLabel("Building or site").selectOption({
        label: "Harbour Residences",
      });
      await dialog.getByRole("button", { name: "Create unit" }).click();
      await expect(dialog).toHaveCount(0);
      await journey.expectText("Flat 5C");
      expect(api.mutations).toContain("place.create");
    });

    await scenario.step("review residents and pending move-ins", async () => {
      await journey.navigate("Residents & households");
      await journey.expectHeading("Residents & households");
      await journey.expectText("Ada Resident");
      await page.getByRole("tab", { name: /Pending move-ins/ }).click();
      await journey.expectText("Tunde Balogun");
      await page.getByRole("tab", { name: /Households/ }).click();
      await journey.expectRegister(
        "Residential households by unit",
        "Ada Resident",
      );
    });

    await scenario.step("open the resident profile and its tabs", async () => {
      await page.goto(
        `${tenant}/admin/residential/occupancies/relationship-resident-1`,
      );
      await journey.expectHeading("Resident profile");
      await journey.expectText("Ada Resident");
      await page.getByRole("tab", { name: "Lease" }).click();
      await expect(page.getByRole("heading", { name: "Leases for this resident" })).toBeVisible();
      await page.getByRole("tab", { name: "Charges" }).click();
      await expect(
        page.getByRole("heading", { name: "Charges assigned to this resident" }),
      ).toBeVisible();
    });

    await scenario.step("review leases, assignments and arrears", async () => {
      await journey.navigate("Leases & agreements");
      await journey.expectHeading("Agreements and what they bill");
      await journey.expectText("Ada Resident");
      await journey.navigate("Assignments");
      await journey.expectHeading("Assignments");
      await journey.expectText("Flat 2B");
      await journey.navigate("Arrears");
      await journey.expectHeading("Arrears");
      await expect(
        page.getByRole("region", { name: "Residential finance summary" }),
      ).toBeVisible();
    });

    await scenario.step("create a residential maintenance request", async () => {
      await journey.navigate("Maintenance");
      await journey.expectHeading("Maintenance requests");
      await journey.expectText("Leaking kitchen tap");
      await page.getByRole("button", { name: "New request" }).click();
      const dialog = page.getByRole("dialog", {
        name: "New resident maintenance",
      });
      await dialog.getByLabel("Space / zone").selectOption({
        label: "Flat 2B",
      });
      await dialog.getByLabel("Title").fill("Broken corridor light");
      await dialog
        .getByLabel("Description")
        .fill("The corridor light beside the stairwell is not working.");
      await dialog.getByRole("button", { name: "Create request" }).click();
      await expect(dialog).toHaveCount(0);
      await journey.expectText("Broken corridor light");
      expect(state.mutations).toContain("maintenance.create");
    });

    await scenario.step("draft a resident announcement", async () => {
      await journey.navigate("Announcements");
      await journey.expectHeading("Announcements");
      await journey.expectText("Water shutdown");
      await page.getByRole("button", { name: "New announcement" }).click();
      const dialog = page.getByRole("dialog", {
        name: "New resident announcement",
      });
      await dialog.getByLabel("Title").fill("Lift servicing");
      await dialog
        .getByLabel("Message")
        .fill("The east lift will be serviced on Friday morning.");
      await dialog.getByRole("button", { name: "Create draft" }).click();
      await expect(dialog).toHaveCount(0);
      await journey.expectText("Lift servicing");
      expect(state.mutations).toContain("residential.announcement.create");
    });

    await scenario.step("review visitors, gates, invitations and movement logs", async () => {
      await journey.navigate("Visitors");
      await journey.expectHeading("Visitors & access");
      await journey.expectText("Maya Okafor");
      await journey.navigate("Gates");
      await journey.expectHeading("Gates");
      await journey.expectText("Main Gate");
      await journey.navigate("Invitations");
      await journey.expectHeading("Visitor invitations");
      await journey.expectText("Maya Okafor");
      await journey.navigate("Movement log");
      await journey.expectHeading("Movement logs");
    });

    await scenario.step("review contractors and the community forum", async () => {
      await journey.navigate("Contractors");
      await journey.expectHeading("Contractors");
      await journey.expectText("Chris Contractor");
      await journey.navigate("Community forum");
      await journey.expectHeading("Community forum");
      await journey.expectText("Courtyard planting plan");
    });

    await scenario.step("review shared charge and place reference surfaces", async () => {
      await page.goto(`${tenant}/admin/charges`);
      await journey.expectHeading("Charge definitions");
      await journey.expectText("residential monthly charge");
      await page.goto(`${tenant}/admin/place-groups`);
      await journey.expectHeading("Place groups");
      await journey.expectText("Harbour Court");
      await page.goto(`${tenant}/admin/places`);
      await journey.expectHeading("Places");
      await journey.expectText("Flat 2B");
    });
  });
});
