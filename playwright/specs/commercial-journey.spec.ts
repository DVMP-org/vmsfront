import { expect, test } from "../fixtures/test";
import { setupDomainJourney } from "../fixtures/domain-journey";
import { DomainJourneyPage } from "../pages/DomainJourneyPage";

test.describe("@canonical @commercial commercial workflow journey", () => {
  test("Site administrator completes the commercial journey across every surface", async ({
    context,
    page,
    scenario,
  }) => {
    const { tenant, state, api } = await setupDomainJourney(
      context,
      page,
      "commercial",
    );
    const journey = new DomainJourneyPage(page);

    await scenario.step("open the commercial overview", async () => {
      await journey.openAdmin(tenant);
      await journey.expectHeading("Overview");
      await expect(
        page.getByRole("region", { name: "Commercial operating summary" }),
      ).toBeVisible();
      for (const name of [
        "Occupancy by building",
        "Lease expiry",
        "Outstanding charges",
        "Maintenance",
        "Contractor access",
      ]) {
        await expect(
          page.getByRole("heading", { name, exact: true }),
        ).toBeVisible();
      }
      await journey.expectText("Brightline Ltd");
    });

    await scenario.step("create and edit commercial spaces in inventory", async () => {
      await journey.navigate("Spaces & inventory");
      await journey.expectHeading("Commercial inventory");
      await journey.expectRegister("Commercial space inventory", "Suite 4B");

      await page.getByRole("button", { name: "Add commercial space" }).click();
      const createDialog = page.getByRole("dialog", {
        name: "Add commercial space",
      });
      await createDialog.getByLabel("Space name").fill("Suite 6A");
      await createDialog.getByRole("button", { name: "Add space" }).click();
      await expect(createDialog).toHaveCount(0);
      await journey.expectRegister("Commercial space inventory", "Suite 6A");
      expect(api.mutations).toContain("place.create");

      await journey
        .registerRow("Commercial space inventory", "Suite 4B")
        .getByRole("button", { name: /Edit/ })
        .click();
      const editDialog = page.getByRole("dialog", {
        name: "Edit commercial space",
      });
      await editDialog
        .getByLabel("Description")
        .fill("Corner office overlooking the marina.");
      await editDialog.getByRole("button", { name: "Save space" }).click();
      await expect(editDialog).toHaveCount(0);
      expect(api.mutations).toContain("place.update");
    });

    await scenario.step("add a business party to a commercial space", async () => {
      await journey.navigate("Parties & tenancies");
      await journey.expectHeading("Parties & tenancies");
      await journey.expectRegister(
        "Commercial business tenants and leases",
        "Brightline Ltd",
      );

      await page.getByRole("button", { name: "Add party" }).click();
      const dialog = page.getByRole("dialog", {
        name: "Add party to a space",
      });
      await dialog
        .getByLabel("Commercial space")
        .selectOption({ label: "Retail Unit 2" });
      await dialog.getByRole("button", { name: /Business party/ }).click();
      await dialog
        .getByRole("button", { name: /Corner Shop Ltd/ })
        .click();
      await dialog.getByLabel("Role").selectOption({ label: "Member" });
      await dialog.getByLabel("Lease end").fill("2027-12-31");
      await dialog.getByRole("button", { name: "Add party" }).click();
      await expect(dialog).toHaveCount(0);
      expect(state.mutations).toContain("place.relationship.create");
    });

    await scenario.step("review commercial assignments and rent roll", async () => {
      await journey.navigate("Assignments");
      await journey.expectHeading("Assignments");
      await journey.expectRegister(
        "Commercial charge assignments",
        "commercial monthly charge",
      );

      await journey.navigate("Rent roll & arrears");
      await journey.expectHeading("Rent roll & arrears");
      await expect(
        page.getByRole("region", { name: "Commercial rent roll metrics" }),
      ).toBeVisible();
      await journey.expectText("Suite 4B");
    });

    await scenario.step("create a commercial maintenance request", async () => {
      await journey.navigate("Facilities & maintenance");
      await journey.expectHeading("Facilities & work orders");
      await journey.expectText("Cooling failure in Suite 4B");
      await page.getByRole("button", { name: "New request" }).click();
      const dialog = page.getByRole("dialog", {
        name: "New facilities & work orders",
      });
      await dialog
        .getByLabel("Space / zone")
        .selectOption({ label: "Suite 4B" });
      await dialog.getByLabel("Title").fill("Lobby door sensor");
      await dialog
        .getByLabel("Description")
        .fill("The lobby door sensor does not report closures.");
      await dialog.getByRole("button", { name: "Create request" }).click();
      await expect(dialog).toHaveCount(0);
      await journey.expectText("Lobby door sensor");
      expect(state.mutations).toContain("maintenance.create");
    });

    await scenario.step("assign commercial employee access", async () => {
      await journey.navigate("Employee access");
      await journey.expectHeading("Employee access");
      await journey.expectRegister(
        "Commercial employee access",
        "Sam Employee",
      );

      await page.getByRole("button", { name: "Assign access" }).click();
      const dialog = page.getByRole("dialog", {
        name: "Assign commercial access",
      });
      await dialog
        .getByLabel("Commercial space")
        .selectOption({ label: "Suite 4B" });
      await dialog.getByRole("button", { name: /Person/ }).click();
      await dialog.getByRole("button", { name: /Sam Employee/ }).click();
      await dialog.getByLabel("End").fill("2027-12-31");
      await dialog.getByRole("button", { name: "Assign access" }).click();
      await expect(dialog).toHaveCount(0);
      expect(state.mutations).toContain("place.relationship.create");
    });

    await scenario.step("review commercial visitors and access registers", async () => {
      await journey.navigate("Visitors");
      await journey.expectHeading("Visitors");
      await journey.expectRegister(
        "Commercial visitor register",
        "Maya Okafor",
      );

      await journey.navigate("Gates");
      await journey.expectHeading("Gates");
      await journey.expectText("Tower Reception");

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

    await scenario.step("review shared commercial reference surfaces", async () => {
      await journey.navigate("Lease register");
      await journey.expectHeading("Agreements and what they bill");
      await journey.expectText("Brightline Ltd");

      await page.goto(`${tenant}/admin/charges`);
      await journey.expectHeading("Charge definitions");
      await journey.expectText("commercial monthly charge");

      await page.goto(`${tenant}/admin/place-groups`);
      await journey.expectHeading("Place groups");
      await journey.expectRegister("Place groups", "Harbour Tower");

      await page.goto(`${tenant}/admin/places`);
      await journey.expectHeading("Places");
      await journey.expectText("Suite 4B");
    });
  });
});
