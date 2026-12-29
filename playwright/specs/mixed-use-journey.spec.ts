import { expect, test } from "../fixtures/test";
import { setupDomainJourney } from "../fixtures/domain-journey";
import { DomainJourneyPage } from "../pages/DomainJourneyPage";

test.describe("@canonical @mixed-use mixed-use workflow journey", () => {
  test("Site administrator completes the mixed-use journey across every surface", async ({
    context,
    page,
    scenario,
  }) => {
    const { tenant, state } = await setupDomainJourney(
      context,
      page,
      "mixed_use",
    );
    const journey = new DomainJourneyPage(page);

    await scenario.step("open mixed-use operations", async () => {
      await journey.openAdmin(tenant);
      await journey.expectHeading("Mixed-use operations");
      await expect(
        page.getByRole("region", { name: "Mixed-use operating summary" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Place structure" }),
      ).toBeVisible();
      await expect(
        page.getByRole("progressbar", {
          name: "Building share of Site inventory",
        }),
      ).toBeVisible();
    });

    await scenario.step("create and edit a shared facility", async () => {
      await journey.navigate("Shared facilities");
      await journey.expectHeading("Shared facilities");
      await journey.expectRegister("Shared facilities", "Residents lounge");

      await page.getByRole("button", { name: "Add facility" }).click();
      const dialog = page.getByRole("dialog", { name: "Add shared facility" });
      await dialog.getByLabel("Facility name").fill("Rooftop garden");
      await dialog
        .getByLabel("Facility type")
        .selectOption({ label: "Garden" });
      await dialog
        .getByLabel("Operating note")
        .fill("Open to all building residents until 22:00.");
      await dialog.getByLabel("Capacity").fill("30");
      await dialog.getByRole("button", { name: "Add facility" }).click();
      await expect(dialog).toHaveCount(0);
      await journey.expectText("Rooftop garden");
      expect(state.mutations).toContain("mixed_use.facility.create");

      const row = journey.registerRow("Shared facilities", "Parking deck");
      await row.getByRole("button", { name: /Edit/ }).click();
      const editDialog = page.getByRole("dialog", {
        name: "Edit shared facility",
      });
      await editDialog.getByLabel("Capacity").fill("36");
      await editDialog.getByRole("button", { name: "Save facility" }).click();
      await expect(editDialog).toHaveCount(0);
      expect(state.mutations).toContain("mixed_use.facility.update");
    });

    await scenario.step("create and approve a shared expense allocation", async () => {
      await journey.navigate("Shared expense allocation");
      await journey.expectHeading("Expense allocation");
      await journey.expectRegister(
        "Shared expense allocations",
        "Shared security",
      );

      await page.getByRole("button", { name: "New allocation" }).click();
      const dialog = page.getByRole("dialog", {
        name: "New shared expense allocation",
      });
      await dialog.getByLabel("Expense title").fill("Utility recharge");
      await dialog.getByLabel("Period start").fill("2027-01-01");
      await dialog.getByLabel("Period end").fill("2027-03-31");
      await dialog.getByLabel("Total amount").fill("60000");
      await dialog
        .getByLabel("Description")
        .fill("Shared water and electricity recharge.");
      await dialog.getByRole("button", { name: "Add domain share" }).click();
      await dialog.getByLabel("Percent").fill("60");
      await dialog.getByRole("button", { name: "Add domain share" }).click();
      await dialog.getByLabel("Domain").nth(1).selectOption({ label: "Commercial" });
      await dialog.getByLabel("Percent").nth(1).fill("40");
      await expect(dialog).toContainText("Ready to create draft");
      await dialog.getByRole("button", { name: "Create draft" }).click();
      await expect(dialog).toHaveCount(0);
      await journey.expectText("Utility recharge");
      expect(state.mutations).toContain("mixed_use.allocation.create");

      const row = journey.registerRow(
        "Shared expense allocations",
        "Utility recharge",
      );
      await row.getByRole("button", { name: /Review/ }).click();
      const review = page.getByRole("dialog", {
        name: "Review expense allocation",
      });
      await expect(review).toContainText("Utility recharge");
      await review.getByRole("button", { name: "Approve allocation" }).click();
      await expect
        .poll(() =>
          state.mutations.includes("mixed_use.allocation.approve"),
        )
        .toBe(true);
      await expect(review).toHaveCount(0);
      await expect(
        journey.registerRow("Shared expense allocations", "Utility recharge"),
      ).toContainText("Approved");
    });

    await scenario.step("review mixed-use people, places and leases", async () => {
      await journey.navigate("People & tenancies");
      await journey.expectHeading("People");
      await journey.expectRegister("Site Parties", "Ada Resident");

      await journey.navigate("Buildings & spaces");
      await journey.expectHeading("Places");
      await journey.expectText("Flat 2B");
      await journey.expectText("Suite 4B");

      await journey.navigate("Place group");
      await journey.expectHeading("Place groups");
      await journey.expectRegister("Place groups", "Harbour Court");

      await journey.navigate("Leases & agreements");
      await journey.expectHeading("Agreements and what they bill");
      await journey.expectText("Ada Resident");

      await journey.navigate("Charge definitions");
      await journey.expectHeading("Charge definitions");
      await journey.expectText("mixed_use monthly charge");
    });

    await scenario.step("create a mixed-use maintenance request", async () => {
      await journey.navigate("Facilities & maintenance");
      await journey.expectHeading("Facilities & maintenance");
      await journey.expectText("Shared pump inspection");
      await page.getByRole("button", { name: "New request" }).click();
      const dialog = page.getByRole("dialog", {
        name: "New facilities & maintenance",
      });
      await dialog
        .getByLabel("Space / zone")
        .selectOption({ label: "Harbour Court" });
      await dialog.getByLabel("Title").fill("Shared gate intercom");
      await dialog
        .getByLabel("Description")
        .fill("The shared gate intercom does not ring apartments.");
      await dialog.getByRole("button", { name: "Create request" }).click();
      await expect(dialog).toHaveCount(0);
      await journey.expectText("Shared gate intercom");
      expect(state.mutations).toContain("maintenance.create");
    });

    await scenario.step("review access registers and community", async () => {
      await journey.navigate("Gates");
      await journey.expectHeading("Gates");
      await journey.expectText("Estate Gate");

      await journey.navigate("Invitations");
      await journey.expectHeading("Visitor invitations");
      await journey.expectText("Maya Okafor");

      await journey.navigate("Visitors");
      await journey.expectHeading("Visitors");
      await journey.expectRegister(
        "Mixed-use visitor register",
        "Maya Okafor",
      );

      await journey.navigate("Movement log");
      await journey.expectHeading("Movement logs");

      await journey.navigate("Contractors");
      await journey.expectHeading("Contractors");
      await journey.expectText("Chris Contractor");

      await journey.navigate("Community forum");
      await journey.expectHeading("Community forum");
      await journey.expectText("Courtyard planting plan");
    });
  });
});
