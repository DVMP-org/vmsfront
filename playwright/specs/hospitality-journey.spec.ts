import { expect, test } from "../fixtures/test";
import { setupDomainJourney } from "../fixtures/domain-journey";
import { DomainJourneyPage } from "../pages/DomainJourneyPage";

test.describe("@canonical @hospitality hospitality workflow journey", () => {
  test("Site administrator completes the hospitality journey across every surface", async ({
    context,
    page,
    scenario,
  }) => {
    const { tenant, state } = await setupDomainJourney(
      context,
      page,
      "hospitality",
    );
    const journey = new DomainJourneyPage(page);

    await scenario.step("open hotel operations", async () => {
      await journey.openAdmin(tenant);
      await journey.expectHeading("Hotel operations");
      await expect(
        page.getByRole("region", { name: "Hospitality operating summary" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Reserved stays" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Room readiness" }),
      ).toBeVisible();
      await journey.expectRegister("Hospitality stays", "Ada Guest");
      await journey.expectText("Ada Future");
    });

    await scenario.step("add and edit a room in inventory", async () => {
      await journey.navigate("Rooms");
      await journey.expectHeading("Room inventory");
      await journey.expectRegister("Hospitality rooms", "Harbour Suite 101");

      await page.getByRole("button", { name: "Add room" }).click();
      const drawer = page.getByRole("dialog", { name: "Add room" });
      await drawer.getByLabel("Room name").fill("Harbour Twin 103");
      await drawer.getByLabel("Room number").fill("103");
      await drawer
        .getByRole("spinbutton", { name: "Nightly rate" })
        .fill("150");
      await drawer.getByRole("button", { name: "Add room" }).click();
      await expect(drawer).toHaveCount(0);
      await journey.expectText("Harbour Twin 103");
      expect(state.mutations).toContain("hospitality.room.create");

      await page
        .getByRole("button", { name: "View Harbour Suite 101 details" })
        .click();
      const editDrawer = page.getByRole("dialog", {
        name: "Room 101",
      });
      await expect(editDrawer.getByLabel("Room name")).toHaveValue(
        "Harbour Suite 101",
      );
      await editDrawer
        .getByLabel("Room name")
        .fill("Harbour Executive Suite 101");
      await editDrawer.getByRole("button", { name: "Save room" }).click();
      await expect(editDrawer).toHaveCount(0);
      await journey.expectText("Harbour Executive Suite 101");
      expect(state.mutations).toContain("hospitality.room.update");
    });

    await scenario.step("manage room categories", async () => {
      await journey.navigate("Room categories");
      await journey.expectHeading("Room categories");
      await journey.expectRegister("Room categories", "Suites");
      await page.getByRole("button", { name: "New category" }).click();
      const drawer = page.getByRole("dialog", { name: "New category" });
      await drawer.getByLabel("Category name").fill("Family");
      await drawer
        .getByLabel("Description")
        .fill("Two connecting rooms with a shared lounge.");
      await drawer.getByRole("button", { name: "Create category" }).click();
      await expect(drawer).toHaveCount(0);
      await journey.expectText("Family");
      expect(state.mutations).toContain("place_group.create");
    });

    await scenario.step("advance a housekeeping task", async () => {
      await journey.navigate("Housekeeping");
      await journey.expectHeading("Housekeeping");
      await journey.expectRegister("Housekeeping tasks", "Harbour Double 102");
      await page.getByRole("button", { name: "Start cleaning" }).click();
      await expect
        .poll(() => state.mutations.includes("hospitality.housekeeping.update"))
        .toBe(true);
      await expect(page.getByText("Task moved to In progress.")).toBeVisible();
    });

    await scenario.step("review availability for the room calendar", async () => {
      await journey.navigate("Availability & stays");
      await journey.expectHeading("Availability");
      const calendar = page.getByRole("region", {
        name: "Room availability calendar",
      });
      await expect(calendar).toBeVisible();
      await expect(calendar).toContainText("Harbour Executive Suite 101");
      await expect(calendar).toContainText("Harbour Double 102");
      await page.getByLabel("Search rooms").fill("102");
      await expect(calendar).not.toContainText("Harbour Executive Suite 101");
      await expect(calendar).toContainText("Harbour Double 102");
    });

    await scenario.step("review guests and open a guest profile", async () => {
      await journey.navigate("Guests");
      await journey.expectHeading("Guests");
      await journey.expectRegister("Site guests", "Ada Guest");

      await page.goto(`${tenant}/admin/hospitality/guests/party-guest-1`);
      await journey.expectHeading("Ada Guest");
      await expect(
        page.getByRole("region", { name: "Guest snapshot" }),
      ).toContainText("Ada Guest");
      await page.getByRole("tab", { name: "Overview" }).click();
      await expect(
        page.getByRole("heading", { name: "Guest profile" }),
      ).toBeVisible();
      await page.getByRole("tab", { name: "Stays & rooms" }).click();
      await journey.expectRegister("Guest stay history", "Harbour Suite 101");
    });

    await scenario.step("post a charge on a guest folio", async () => {
      await journey.navigate("Guest folios & billing");
      await journey.expectHeading("Guest billing");
      await journey.expectRegister("Guest folios", "Ada Guest");
      await page
        .getByRole("link", { name: "View folio" })
        .filter({ visible: true })
        .first()
        .click();
      await journey.expectHeading("Guest folio");
      await journey.expectRegister("Guest folio lines", "Room night");
      await page
        .getByPlaceholder("Minibar, laundry, room service…")
        .fill("Minibar");
      await page.getByLabel("Amount (NGN)").fill("25");
      await page.getByRole("button", { name: "Post charge" }).click();
      await expect
        .poll(() => state.mutations.includes("hospitality.folio.line.create"))
        .toBe(true);
      await journey.expectText("Minibar");
    });

    await scenario.step("quote a guest service request", async () => {
      await journey.navigate("Guest service requests");
      await journey.expectHeading("Guest service requests");
      await journey.expectRegister("Guest service requests", "Extra towels");
      const review = page.getByRole("button", { name: "Review" });
      if (await review.isVisible()) {
        await review.click();
      } else {
        await page.getByRole("button", { name: "Extra towels" }).click();
      }
      const drawer = page.getByRole("dialog", {
        name: "Guest service request",
      });
      await expect(drawer).toContainText("Extra towels");
      await drawer.getByLabel("Service details").fill("Laundry service");
      await drawer.getByLabel("Amount").fill("20");
      await drawer.getByRole("button", { name: "Send quote" }).click();
      await expect
        .poll(() =>
          state.mutations.includes("hospitality.service_request.act"),
        )
        .toBe(true);
      await expect(drawer).toContainText("Quote sent");
      await page.keyboard.press("Escape");
      await expect(drawer).toHaveCount(0);
    });

    await scenario.step("review room maintenance and contractors", async () => {
      await journey.navigate("Room maintenance");
      await journey.expectHeading("Room & engineering maintenance");
      await journey.expectText("Loose shower fitting");
      await journey.navigate("Contractors");
      await journey.expectHeading("Contractors");
      await journey.expectText("Chris Contractor");
    });

    await scenario.step("review hospitality access registers", async () => {
      await journey.navigate("Gates");
      await journey.expectHeading("Gates");
      await journey.expectText("Hotel Entrance");
      await journey.navigate("Invitations");
      await journey.expectHeading("Visitor invitations");
      await journey.expectText("Maya Okafor");
      await journey.navigate("Visitors");
      await journey.expectHeading("Visitors");
      await journey.expectText("Maya Okafor");
      await journey.navigate("Movement log");
      await journey.expectHeading("Movement logs");
    });

    await scenario.step("review bookings, booking forms and detail", async () => {
      await journey.navigate("Bookings");
      await journey.expectHeading("Bookings");
      await journey.expectRegister("Site bookings", "Ada Guest");
      await page
        .getByRole("button", { name: "Open the booking from Ada Guest" })
        .click();
      const drawer = page.getByRole("dialog", { name: "BK-2048" });
      await expect(drawer).toContainText("Ada Guest");
      await drawer.getByRole("link", { name: /View full booking/ }).click();
      await journey.expectHeading("BK-2048");
      await expect(page.getByText("Ada Guest").first()).toBeVisible();

      await page.goto(`${tenant}/admin/bookings`);
      await page.getByRole("button", { name: "New booking" }).click();
      const create = page.getByRole("dialog", { name: "New booking" });
      await expect(create.getByLabel("How did they reach us?")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(create).toHaveCount(0);
    });

    await scenario.step("review reservations, reservation forms and detail", async () => {
      await page.goto(`${tenant}/admin/reservations`);
      await journey.expectHeading("Reservations");
      await journey.expectRegister("Site reservations", "Ada Future");
      await page
        .getByRole("button", { name: "Open the reservation from Ada Future" })
        .click();
      const drawer = page.getByRole("dialog", { name: "RS-1048" });
      await expect(drawer).toContainText("Ada Future");
      await drawer.getByRole("link", { name: /View full reservation/ }).click();
      await journey.expectHeading("RS-1048");
      await expect(
        page.getByRole("region", { name: "Financial information" }),
      ).toBeVisible();

      await page.goto(`${tenant}/admin/reservations`);
      await page.getByRole("button", { name: "New reservation" }).click();
      const create = page.getByRole("dialog", { name: "New reservation" });
      await expect(create.getByLabel("How did they reach us?")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(create).toHaveCount(0);
    });

    await scenario.step("review charge definitions", async () => {
      await page.goto(`${tenant}/admin/charges`);
      await journey.expectHeading("Charge definitions");
      await journey.expectText("hospitality monthly charge");
    });
  });
});
