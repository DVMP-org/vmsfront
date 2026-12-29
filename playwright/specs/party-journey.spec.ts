import { expect, test } from "../fixtures/test";
import { setupPartyJourney } from "../fixtures/party-journey";
import { RoleJourneyPage } from "../pages/RoleJourneyPage";

test.describe("@canonical @party party workflow journey", () => {
  test("Party member completes the residential workspace journey across every surface", async ({
    context,
    page,
    scenario,
  }) => {
    const { tenant, state, api } = await setupPartyJourney(context, page);
    const journey = new RoleJourneyPage(page);
    const base = "/workspace/place-harbour-2b";

    await scenario.step("open the party lobby and enter the place workspace", async () => {
      await journey.open(tenant, "/?lobby=1");
      await journey.expectHeading("Workspaces");
      await expect(
        page.getByRole("heading", { name: "My workspaces" }),
      ).toBeVisible();
      await page
        .getByRole("button", {
          name: "Open Harbour Residences - Flat 2B workspace",
        })
        .click();
      await journey.expectUrl(/\/workspace\/place-harbour-2b\/?$/);
      await expect(
        page.getByRole("region", { name: "Your Place and next payment" }),
      ).toBeVisible();
      await journey.expectText("Flat 2B — Harbour Residences");
      await journey.expectText("Monthly service charge");
      await journey.expectText("Visit — Maya Okafor");
      await journey.expectText("Maintenance — Leaking kitchen tap");
      await journey.expectText("Water shutdown tomorrow");
      await expect(
        page.getByRole("navigation", { name: "Quick actions" }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Open your badge QR code" })
        .click();
      const badgeDialog = page.getByRole("dialog", { name: "Your badge" });
      await expect(badgeDialog).toContainText("BADGE-ADA-001");
      await badgeDialog.getByRole("button", { name: "Close dialog" }).click();
      await expect(badgeDialog).toHaveCount(0);
    });

    await scenario.step("review announcements and filter notices", async () => {
      await journey.navigate("Announcements", "Place workspace");
      await journey.expectHeading("Announcements");
      await journey.expectText("Water shutdown tomorrow");
      await page.getByRole("tab", { name: /Important/ }).click();
      await journey.expectText("Water shutdown tomorrow");
      await page.getByRole("tab", { name: /All/ }).click();
      await page.getByLabel("Search announcements", { exact: true }).fill("lift");
      await journey.expectText("Lift servicing on Friday");
      await expect(
        page.getByText("Recycling collection day").filter({ visible: true }),
      ).toHaveCount(0);
      await page.getByLabel("Search announcements", { exact: true }).fill("");
    });

    await scenario.step("create and manage visitor invitations", async () => {
      await journey.navigate("Invitations", "Place workspace");
      await journey.expectHeading("Invitations");
      await journey.expectText("Maya Okafor");
      await page.getByRole("button", { name: "Invite visitor" }).click();
      const drawer = page.getByRole("dialog", { name: "Create invitation" });
      await drawer.getByLabel("Purpose", { exact: true }).fill("Cousin visit");
      await drawer.getByPlaceholder("Full name").fill("Zara Okoye");
      await drawer.getByRole("textbox", { name: "Email", exact: true }).fill("zara@example.test");
      await drawer.getByRole("button", { name: "Submit invitation" }).click();
      await expect(drawer).toHaveCount(0);
      await journey.expectText("Zara Okoye");
      expect(state.mutations).toContain("workspace.invitation.create");

      await page
        .getByRole("button", { name: "Open invitation VIS-9103" })
        .click();
      const detail = page.getByRole("dialog", { name: "Zara Okoye" });
      await expect(detail).toContainText("Visitor journey");
      await detail
        .getByRole("button", { name: "Close invitation details" })
        .click();
      await expect(detail).toHaveCount(0);

      await page
        .getByRole("button", { name: "Open invitation VIS-9001" })
        .click();
      const seeded = page.getByRole("dialog", { name: "Maya Okafor" });
      await expect(seeded).toContainText("Visitor journey");
      await seeded.getByRole("button", { name: "Revoke invitation" }).click();
      const confirm = page.getByRole("dialog", {
        name: "Revoke invitation?",
      });
      await confirm
        .getByRole("button", { name: "Revoke invitation" })
        .click();
      await expect.poll(() => state.mutations).toContain(
        "workspace.invitation.revoke",
      );
      await seeded
        .getByRole("button", { name: "Close invitation details" })
        .click();
    });

    await scenario.step("review visitors and movement records", async () => {
      await journey.navigate("Visitors", "Place workspace");
      await journey.expectHeading("Visitors");
      await page.getByRole("tab", { name: /All/ }).click();
      await journey.expectText("Maya Okafor");
      await page.getByRole("tab", { name: /Currently visiting/ }).click();
      await journey.expectText("Daniel Mensah");
      await page.getByRole("tab", { name: /History/ }).click();
      await journey.expectText("Chris Contractor");

      await journey.navigate("Movement log", "Place workspace");
      await journey.expectHeading("Movement log");
      await journey.expectText("Maya Okafor");
      await page
        .getByRole("button", { name: "Expand visitor journey" })
        .first()
        .click();
      await journey.expectText("Main Gate — Entry");
      await page.goto(`${tenant}${base}/movements/maya-okafor`);
      await journey.expectHeading("Maya Okafor");
      await journey.expectText("Journey summary");
      await journey.expectText("Main Gate");
      await journey.expectText("Every scan");
    });

    await scenario.step("report a maintenance issue", async () => {
      await journey.navigate("Maintenance requests", "Place workspace");
      await journey.expectHeading("Maintenance requests");
      await page.getByRole("tab", { name: /In progress/ }).click();
      await journey.expectText("Leaking kitchen tap");
      await page.getByRole("button", { name: "Report an issue" }).click();
      const drawer = page.getByRole("dialog", {
        name: "New maintenance request",
      });
      await drawer
        .getByRole("textbox", { name: "Title (required)" })
        .fill("Broken corridor light");
      await drawer
        .getByRole("textbox", { name: "Describe the issue (required)" })
        .fill("The corridor light beside the stairwell is not working.");
      await drawer
        .getByRole("combobox", { name: "Category (required)" })
        .selectOption("electrical");
      await drawer
        .getByRole("combobox", { name: "Priority (required)" })
        .selectOption("high");
      await drawer.getByRole("button", { name: "Submit request" }).click();
      await expect(drawer).toHaveCount(0);
      await page.getByRole("tab", { name: /Open/ }).click();
      await journey.expectText("Broken corridor light");
      expect(state.mutations).toContain("workspace.maintenance.create");
    });

    await scenario.step("review charges and acknowledge a flexible fee", async () => {
      await journey.navigate("My charges", "Place workspace");
      await journey.expectHeading("My charges");
      await journey.expectText("Monthly service charge");
      await journey.expectText("Waste management levy");
      await page
        .getByRole("button", { name: "Open Waste management levy" })
        .filter({ visible: true })
        .first()
        .click();
      await journey.expectText("Waste management levy");
      await page
        .getByRole("button", { name: "Acknowledge frequency" })
        .click();
      const modal = page.getByRole("dialog", { name: "Acknowledge this fee" });
      await modal
        .getByRole("combobox", { name: "How often will you pay? (required)" })
        .selectOption("quarterly");
      await modal
        .getByLabel("Note", { exact: true })
        .fill("Quarterly works with our household budget.");
      await modal
        .getByRole("button", { name: "Acknowledge Quarterly" })
        .click();
      await expect(modal).toHaveCount(0);
      await expect.poll(() => state.mutations).toContain(
        "workspace.charge.acknowledge",
      );
      await journey.expectText("acknowledged Quarterly");
    });

    await scenario.step("acknowledge, accept and activate the lease", async () => {
      await journey.navigate("My lease", "Place workspace");
      await journey.expectHeading("My lease");
      await journey.expectText("RES-2026-001");
      await journey.expectText("Tenancy agreement");
      await page.getByRole("button", { name: "Acknowledge" }).click();
      await expect.poll(() => state.mutations).toContain(
        "workspace.lease.document.acknowledge",
      );
      await journey.expectText("Acknowledged");
      await page.getByLabel("Service charge", { exact: true }).selectOption("quarterly");
      await page.getByRole("button", { name: "Accept lease" }).click();
      await expect(
        page.getByRole("button", { name: "Activate lease" }),
      ).toBeVisible();
      const choices = Array.isArray(state.lastAcceptPayload?.charge_lines)
        ? (state.lastAcceptPayload?.charge_lines as Array<Record<string, unknown>>)
        : [];
      expect(choices).toEqual([
        { line_id: "lease-line-service", cadence: "quarterly" },
      ]);
      await page.getByRole("button", { name: "Activate lease" }).click();
      await expect.poll(() => state.lease.status).toBe("active");
      expect(state.mutations).toContain("workspace.lease.activate");
    });

    await scenario.step("acknowledge a shared place document", async () => {
      await journey.navigate("Documents", "Place workspace");
      await journey.expectHeading("Documents");
      await journey.expectText("Building rules");
      await journey.expectText("Fire safety certificate");
      await page.getByRole("button", { name: "Acknowledge" }).click();
      await expect.poll(() => state.mutations).toContain(
        "workspace.document.acknowledge",
      );
      await journey.expectText("Acknowledged");
    });

    await scenario.step("update the shared profile", async () => {
      await journey.navigate("My profile", "Place workspace");
      await journey.expectHeading("Profile");
      await expect(
        page.getByRole("textbox", { name: "First name (required)" }),
      ).toHaveValue("Ada");
      await expect(
        page.getByRole("textbox", { name: "Last name (required)" }),
      ).toHaveValue("Resident");
      await page.getByLabel("Phone", { exact: true }).fill("+2348010000099");
      await page.getByRole("button", { name: "Save changes" }).click();
      await journey.expectText("Your profile was saved.");
      expect(api.mutations).toContain("profile.update");
    });

    await scenario.step("manage place preferences and household access", async () => {
      await journey.navigate("Place settings", "Place workspace");
      await journey.expectHeading("Place settings");
      await page.getByRole("switch", { name: "Require visitor approval" }).click();
      await page.getByRole("button", { name: "Save changes" }).click();
      await journey.expectText("Preferences saved.");

      await page
        .getByRole("button", { name: "Add household member" })
        .click();
      const drawer = page.getByRole("dialog", {
        name: "Add household member",
      });
      await drawer
        .getByRole("textbox", { name: "Full name (required)" })
        .fill("Kemi Resident");
      await drawer
        .getByRole("textbox", { name: "Email (required)" })
        .fill("kemi.resident@example.test");
      await drawer.getByRole("button", { name: "Add member" }).click();
      await expect(drawer).toHaveCount(0);
      await journey.expectText("Kemi Resident");
      expect(state.mutations).toContain("workspace.member.add");

      await page
        .getByRole("button", {
          name: "Remove Kemi Resident from this Place",
        })
        .click();
      const remove = page.getByRole("dialog", {
        name: "Remove household access?",
      });
      await remove.getByRole("button", { name: "Remove access" }).click();
      await expect(remove).toHaveCount(0);
      await expect(
        page.getByText("Kemi Resident").filter({ visible: true }),
      ).toHaveCount(0);
      expect(state.mutations).toContain("workspace.member.remove");
    });

    await scenario.step("review wallet activity and start a top-up", async () => {
      await journey.navigate("Wallet", "Place workspace");
      await journey.expectHeading("Wallet");
      await page.getByRole("heading", { name: "Wallet Balance" }).waitFor();
      await journey.expectText("75,000");
      await journey.expectText("Waiting for payment confirmation");
      await journey.expectText("WAL-FUND-001");
      await page
        .getByRole("button", { name: "WAL-FUND-001", exact: true })
        .filter({ visible: true })
        .first()
        .click();
      const receipt = page.getByRole("dialog", { name: "Wallet receipt" });
      await expect(receipt).toContainText("Ledger lines");
      await expect(receipt).toContainText("Balanced");
      await receipt.getByRole("button", { name: "Close", exact: true }).click();
      await expect(receipt).toHaveCount(0);

      await page
        .getByRole("combobox", { name: "Filter transaction category" })
        .selectOption("settlement");
      await journey.expectText("WAL-PAY-002");
      await page
        .getByRole("combobox", { name: "Filter transaction category" })
        .selectOption("all");

      await page.getByRole("button", { name: "Top Up Wallet" }).click();
      const fund = page.getByRole("dialog", { name: "Fund wallet" });
      await fund
        .getByRole("spinbutton", { name: "Amount (required)" })
        .fill("15000");
      await fund
        .getByRole("button", { name: "Continue to payment" })
        .click();
      await expect(fund).toHaveCount(0);
      expect(state.mutations).toContain("workspace.wallet.top_up");
      await journey.expectText("2 pending");
    });

    await scenario.step("create a forum discussion and reply", async () => {
      await journey.navigate("Community forum", "Place workspace");
      await journey.expectHeading("Community forum");
      await journey.expectText("Courtyard planting plan");
      await page
        .getByRole("button", { name: "Start a discussion" })
        .click();
      const modal = page.getByRole("dialog", {
        name: "Start a discussion",
      });
      await modal.getByLabel("Discussion title", { exact: true }).fill("Bike storage");
      await modal
        .getByLabel("Your message", { exact: true })
        .fill("Can we add a covered bike rack near the west entrance?");
      await modal
        .getByRole("button", { name: "Publish discussion" })
        .click();
      await expect(page).toHaveURL(/\/forums\/topic\/forum-topic-2\/?$/);
      await journey.expectHeading("Bike storage");
      expect(state.mutations).toContain("workspace.forum.topic.create");
      await page
        .getByPlaceholder("Share your thoughts or ask a question…")
        .fill("I would use a covered rack every day.");
      await page.getByRole("button", { name: "Post reply" }).click();
      await journey.expectText("I would use a covered rack every day.");
      expect(state.mutations).toContain("workspace.forum.reply");
      await page.getByRole("link", { name: "All discussions" }).click();
      await journey.expectHeading("Community forum");
      await journey.expectText("Courtyard planting plan");
    });
  });
});
