import { expect, test } from "../fixtures/test";
import { setupSiteAdminJourney } from "../fixtures/site-admin-journey";
import { RoleJourneyPage } from "../pages/RoleJourneyPage";

test.describe("@canonical @site-admin site administrator workflow journey", () => {
  test("Site administrator works the overview, operations, finance, settings and integrations", async ({
    context,
    page,
    scenario,
  }) => {
    const { api, tenant } = await setupSiteAdminJourney(context, page);
    const journey = new RoleJourneyPage(page);

    await scenario.step("open the residential administration overview", async () => {
      await journey.open(tenant, "/admin");
      await journey.expectHeading("Overview");
      await expect(
        page.getByRole("region", { name: "Residential operating summary" }),
      ).toContainText("Units");
      await journey.expectText("Harbour Residences");
      const toggle = page.getByRole("button", { name: "Toggle navigation" });
      if (await toggle.isVisible()) await toggle.click();
      const drawer = page.getByRole("dialog", { name: "Workspace navigation" });
      const navScope = (await drawer.isVisible()) ? drawer : page.locator("aside");
      const nav = navScope.getByRole("navigation").first();
      for (const label of [
        "Overview",
        "Invitations",
        "Movement log",
        "Community forum",
        "Documents",
        "Site configuration",
      ]) {
        await expect(
          nav.getByRole("link", { name: label, exact: true }).first(),
        ).toBeVisible();
      }
      if (await drawer.isVisible()) {
        await page.keyboard.press("Escape");
      }
    });

    await scenario.step("review the attention board and filter decisions", async () => {
      await page.goto(`${tenant}/admin/attention`);
      await journey.expectHeading("Attention board");
      await expect(
        page.getByRole("region", { name: "Attention summary" }),
      ).toContainText("Open items");
      const categories = page.getByRole("list", {
        name: "Attention categories",
      });
      await expect(categories).toContainText("Billing");
      await expect(categories).toContainText("Maintenance");
      await categories.getByRole("button", { name: /Maintenance/ }).click();
      await journey.expectText("Maintenance past due");
      await expect(page.getByText("Charge past due")).toHaveCount(0);
      const search = page.getByRole("searchbox", {
        name: "Search attention items",
      });
      await search.fill("Harbour");
      await expect(page.getByText("1 open")).toBeVisible();
      await Promise.all([
        page.waitForResponse(
          (response) =>
            response.url().includes("/admin/operations/attention") &&
            response.request().method() === "GET",
        ),
        page.getByRole("button", { name: "Refresh" }).click(),
      ]);
      await page.getByRole("link", { name: "Back to dashboard" }).click();
      await journey.expectUrl(/\/admin\/?(?:\?site_id=site-harbour)?$/);
    });

    await scenario.step("organise the document library", async () => {
      await journey.navigate("Documents", "Workspace navigation");
      await journey.expectHeading("Documents");
      const library = page.getByRole("region", { name: "Document library" });
      await expect(
        page.getByRole("complementary", { name: "Folder navigation" }),
      ).toContainText("Leases");
      await expect(library).toContainText("Resident handbook");

      await page.getByRole("button", { name: "New folder" }).click();
      const folderDialog = page.getByRole("dialog", { name: "Create folder" });
      await folderDialog.getByLabel("Folder name").fill("Policies");
      await folderDialog.getByRole("button", { name: "Create folder" }).click();
      await expect(folderDialog).toHaveCount(0);
      await expect.poll(() => api.mutations).toContain("document.folder.create");
      await expect(
        page.getByRole("button", { name: "Open folder Policies" }),
      ).toBeVisible();

      await page.getByRole("button", { name: "Open folder Leases" }).first().click();
      await expect(page.getByRole("heading", { name: "Leases" })).toBeVisible();
      await page
        .getByRole("button", { name: "Preview Resident handbook" })
        .click();
      const preview = page.getByRole("dialog", { name: "Resident handbook" });
      await expect(preview).toBeVisible();
      await expect(preview).toContainText("resident-handbook.pdf");
      await preview.getByRole("button", { name: "Close dialog" }).click();

      await page
        .getByRole("button", { name: "Actions for Resident handbook" })
        .click();
      const documentActions = page.getByText("Acknowledgements (1)");
      await documentActions.click();
      const acknowledgements = page.getByRole("region", {
        name: "Document acknowledgements",
      });
      await expect(acknowledgements).toContainText("Ada Okafor");
      await acknowledgements.getByRole("button", { name: "Close" }).click();

      await page
        .getByRole("button", { name: "Actions for Resident handbook" })
        .click();
      await page.getByRole("button", { name: "Edit details" }).click();
      const editDialog = page.getByRole("dialog", { name: "Edit document" });
      await editDialog.getByLabel("Title").fill("Resident handbook 2027");
      await editDialog.getByRole("button", { name: "Save changes" }).click();
      await expect(editDialog).toHaveCount(0);
      await expect.poll(() => api.mutations).toContain("document.update");
      await journey.expectText("Resident handbook 2027");
    });

    await scenario.step("create a charge, assign it and record a schedule waiver", async () => {
      await page.goto(`${tenant}/admin/charges/new`);
      await journey.expectHeading("Charge definitions");
      const createDrawer = page.getByRole("dialog", { name: "Create a charge" });
      await expect(createDrawer).toBeVisible();
      await createDrawer.getByLabel(/Name/).fill("Annual lift levy");
      await createDrawer
        .getByLabel("Description")
        .fill("Lift maintenance across the year");
      await createDrawer.getByLabel(/Total for the tenure/).fill("240000");
      await createDrawer.getByLabel(/Recurrence/).selectOption("yearly");
      await createDrawer.getByLabel(/Tenure ends/).fill("2027-12-31");
      await createDrawer.getByRole("button", { name: "Create charge" }).click();
      await expect.poll(() => api.mutations).toContain("charge.definition.create");
      await journey.expectUrl(/\/admin\/charges\/definitions\/charge-created-2\/?$/);
      await journey.expectHeading("Charge definition");
      await journey.expectText("Annual lift levy");
      await expect(
        page.getByRole("heading", { name: "Billing activity" }),
      ).toBeVisible();

      await page.getByRole("button", { name: "Assign charge" }).click();
      const assignDrawer = page.getByRole("dialog", {
        name: "Assign Annual lift levy",
      });
      const placeList = assignDrawer.getByRole("listbox", { name: "Places" });
      await placeList.getByRole("option", { name: /Flat 2B/ }).click();
      await assignDrawer.getByRole("button", { name: "Assign charge" }).click();
      await expect.poll(() => api.mutations).toContain("charge.assign.targets");
      await journey.expectUrl(/\/admin\/charges\/assignments\/assignment-created-3\/?$/);
      await journey.expectHeading("Charge assignment");
      await journey.expectText("Annual lift levy");
      await journey.expectText("Flat 2B");

      await page.goto(`${tenant}/admin/charges/schedules`);
      await journey.expectHeading("Charge register");
      await journey.expectText("Quarterly service charge");
      await journey.expectText("Ada Okafor");
      const search = page.getByRole("searchbox", {
        name: /Search charge, Place or responsible Party/i,
      });
      await search.fill("Quarterly");
      await expect(page.getByText(/1 schedule in this Site/)).toBeVisible();

      await page.goto(
        `${tenant}/admin/charges/assignments/assignment-flat-2b`,
      );
      await journey.expectHeading("Charge assignment");
      const schedulesTable = page.getByRole("table", {
        name: "Charge schedules",
      });
      await expect(schedulesTable).toContainText("NGN");
      await page.getByRole("button", { name: "History" }).first().click();
      const waiverDrawer = page.getByRole("dialog", {
        name: "Schedule adjustments",
      });
      await expect(waiverDrawer).toContainText("Billed");
      await expect(waiverDrawer).toContainText("Remaining");
      await waiverDrawer.getByLabel("Amount").fill("5000");
      await waiverDrawer
        .getByLabel("Reason")
        .fill("Goodwill credit for gate downtime");
      await waiverDrawer.getByRole("button", { name: "Record waiver" }).click();
      await expect(waiverDrawer).toHaveCount(0);
      await expect.poll(() => api.mutations).toContain("charge.schedule.waive");
      await expect(schedulesTable).toContainText("25,000");

      await page.goto(`${tenant}/admin/charges/definitions/charge-service-fee`);
      await journey.expectHeading("Charge definition");
      await journey.expectText("Quarterly service charge");
      await page
        .getByRole("button", { name: "Deactivate future assignments" })
        .click();
      await expect.poll(() => api.mutations).toContain("charge.definition.update");
      await expect(
        page.getByRole("button", { name: "Activate charge" }),
      ).toBeVisible();
    });

    await scenario.step("review and revoke a visitor invitation", async () => {
      await page.goto(`${tenant}/admin/invitations`);
      await journey.expectHeading("Visitor invitations");
      await journey.expectText("Maya Okafor");
      await page.getByRole("link", { name: "Maya Okafor" }).first().click();
      await journey.expectUrl(/\/admin\/invitations\/invitation-visit\/?$/);
      await journey.expectHeading("Maya Okafor");
      await journey.expectText("Invitation / VIS-3001");
      await journey.expectText("Invitation facts");
      await journey.expectText("Flat 2B");
      await journey.expectText("Guests (1)");
      await journey.expectText("Access history");
      await journey.expectText("Visit 1");
      await journey.expectText("Visitor journey");
      await page.getByRole("button", { name: "Revoke access" }).click();
      const confirm = page.getByRole("dialog", { name: "Revoke invitation?" });
      await confirm.getByRole("button", { name: "Revoke invitation" }).click();
      await expect(confirm).toHaveCount(0);
      await expect.poll(() => api.mutations).toContain("invitation.revoke");
      await expect(page.getByRole("status")).toContainText(
        "Invitation revoked.",
      );
      await expect(
        page.getByRole("button", { name: "Revoke access" }),
      ).toHaveCount(0);
    });

    await scenario.step("review movement logs, the movement record and checkpoint passage", async () => {
      await page.goto(`${tenant}/admin/passages`);
      await journey.expectHeading("Movement logs");
      await journey.expectText("Maya Okafor");
      await journey.expectText("Main Gate");
      await page
        .getByRole("button", { name: "View movement details for Maya Okafor" })
        .click();
      const movementDrawer = page.getByRole("dialog", {
        name: "Movement details",
      });
      await expect(movementDrawer).toContainText("Movement record");
      await movementDrawer.getByRole("link", { name: "View full details" }).click();
      await journey.expectUrl(/\/admin\/passages\/access-event-7\/?$/);
      await journey.expectHeading("Movement record");
      await journey.expectText("Granted");
      await journey.expectText("Person and credential");
      await journey.expectText("Movement and checkpoint");
      await journey.expectText("Decision and audit");
      await journey.expectText("VIS-3001-A");
      await journey.expectText(
        "Event data is read from the access history record and cannot be edited here.",
      );

      await page.goto(
        `${tenant}/admin/checkpoints/gate-main/events/access-event-7`,
      );
      await journey.expectHeading("Passage record");
      const passage = page.getByRole("region", { name: "Passage result" });
      await expect(passage).toContainText("Maya Okafor · Check-in");
      await expect(passage).toContainText("Allowed");
      await passage.getByRole("link", { name: "Open access event" }).click();
      await journey.expectUrl(/\/admin\/passages\/access-event-7\/?$/);
    });

    await scenario.step("configure payment, branding, mail and subscription settings", async () => {
      await page.goto(`${tenant}/admin/settings?tab=payment`);
      await journey.expectHeading("Organization configuration");
      const settingsNav = page.getByRole("navigation", {
        name: "Organization configuration sections",
      });
      for (const label of [
        "Payment gateways",
        "Branding",
        "Mail delivery",
        "Subscription",
      ]) {
        await expect(
          settingsNav.getByRole("link", { name: label }),
        ).toBeVisible();
      }
      await expect(
        page.getByRole("heading", { name: "Payment Gateways" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Edit Paystack" }).click();
      const gatewayDialog = page.getByRole("dialog", {
        name: "Edit Payment Gateway",
      });
      await expect(gatewayDialog.getByLabel("Gateway Name")).toBeDisabled();
      await gatewayDialog
        .getByLabel("Description")
        .fill("Card, bank and transfer payments");
      await gatewayDialog.getByLabel("Sandbox mode").uncheck();
      await gatewayDialog.getByRole("button", { name: "Update Gateway" }).click();
      await expect(gatewayDialog).toHaveCount(0);
      await expect.poll(() => api.mutations).toContain("payment.gateway.update");
      await journey.expectText("Card, bank and transfer payments");

      await settingsNav.getByRole("link", { name: "Branding" }).click();
      await journey.expectUrl(/\/admin\/settings\?tab=branding\/?$/);
      await expect(page.getByText("Active Theme: Harbour Classic")).toBeVisible();
      const themesTable = page.getByRole("table", { name: "Branding themes" });
      await expect(themesTable).toContainText("Harbour Classic");
      await page.getByRole("button", { name: "Create Theme" }).click();
      const themeDialog = page.getByRole("dialog", {
        name: "Create Branding Theme",
      });
      await themeDialog.getByLabel("Theme Name").fill("Marina Fresh");
      await themeDialog.getByRole("button", { name: "Create Theme" }).click();
      await expect(themeDialog).toHaveCount(0);
      await expect.poll(() => api.mutations).toContain("branding.theme.create");
      await expect(themesTable).toContainText("Marina Fresh");
      await page.getByRole("button", { name: "Delete Marina Fresh" }).click();
      const deleteDialog = page.getByRole("dialog", { name: "Delete Theme" });
      await deleteDialog.getByRole("button", { name: "Delete", exact: true }).click();
      await expect.poll(() => api.mutations).toContain("branding.theme.delete");
      await expect(themesTable).not.toContainText("Marina Fresh");

      await settingsNav.getByRole("link", { name: "Mail delivery" }).click();
      await journey.expectUrl(/\/admin\/settings\?tab=mailer\/?$/);
      await expect(
        page.getByRole("heading", { name: "Mailer Settings" }),
      ).toBeVisible();
      await page.getByLabel(/SMTP Host/).fill("smtp.eu.example.test");
      await page.getByRole("button", { name: "Save SMTP Settings" }).click();
      await expect.poll(() => api.mutations).toContain("mailer.settings.update");
      const mailerNav = page.getByRole("navigation", {
        name: "Mailer settings sections",
      });
      await mailerNav.getByRole("button", { name: "Templates" }).click();
      await expect(
        page.getByRole("heading", { name: "Email Templates" }),
      ).toBeVisible();
      await mailerNav.getByRole("button", { name: "Sender Settings" }).click();
      await page.getByLabel(/From Email/).fill("hello@harbour.test");
      await page.getByRole("button", { name: "Save Sender Settings" }).click();
      await expect
        .poll(() => api.mutations.filter((item) => item === "mailer.settings.update").length)
        .toBeGreaterThanOrEqual(2);

      await settingsNav.getByRole("link", { name: "Subscription" }).click();
      await journey.expectUrl(/\/admin\/settings\?tab=subscription\/?$/);
      await expect(page.getByText("Current Plan")).toBeVisible();
      await journey.expectText("Pro Plan");
      await journey.expectText("Plan limits and benefits");
      await journey.expectText("2 used of 5 · 3 available");
      await page.getByRole("button", { name: "Change Plan" }).click();
      const planDialog = page.getByRole("dialog", { name: "Change Plan" });
      await planDialog.getByRole("button", { name: /Enterprise Plan/ }).click();
      await planDialog.getByRole("button", { name: "Change Plan" }).click();
      await expect(planDialog).toHaveCount(0);
      await expect.poll(() => api.mutations).toContain("subscription.update");
      await journey.expectText("Enterprise Plan");

      const subscriptionNav = page.getByRole("navigation", {
        name: "Subscription sections",
      });
      await subscriptionNav.getByRole("button", { name: "Invoices" }).click();
      await expect(
        page.getByRole("heading", { name: "Billing History" }),
      ).toBeVisible();
      await journey.expectText("Invoice #INVOICE-");
      await journey.expectText("Paid");

      await subscriptionNav.getByRole("button", { name: "Billing" }).click();
      await expect(page.getByText("Visa ending in 4242")).toBeVisible();
      await expect(page.getByText("Billing Information")).toBeVisible();
      await page.getByLabel("Billing Email").fill("billing2@harbour.test");
      await page.getByRole("button", { name: "Save Changes" }).click();
      await expect.poll(() => api.mutations).toContain("billing.settings.update");
    });

    await scenario.step("update the integration, credentials, verification and charge selection", async () => {
      await page.goto(`${tenant}/admin/integrations`);
      await journey.expectHeading("Integrations");
      await expect(
        page.getByRole("region", { name: "Integration summary" }),
      ).toContainText("Connected");
      await journey.expectText("Paystack");
      await page.getByRole("button", { name: "Configure" }).click();
      await journey.expectUrl(/\/admin\/integrations\/integration-paystack\/?$/);
      await journey.expectHeading("Paystack");
      await journey.expectText("Configured");
      const integrationSwitch = page.getByRole("switch");
      await expect(integrationSwitch).toHaveAttribute("aria-checked", "true");
      await page.getByLabel(/Secret Key/).fill("sk_test_replaced");
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect.poll(() => api.mutations).toContain(
        "integration.credentials.update",
      );
      await page.getByRole("button", { name: "Test credential values" }).click();
      await expect.poll(() => api.mutations).toContain(
        "integration.test_credentials",
      );
      await expect(page.getByText("Credentials verified")).toBeVisible();
      await page.getByRole("button", { name: "Provider setup actions" }).click();
      const actionsDialog = page.getByRole("dialog", {
        name: "Provider setup actions",
      });
      await expect(actionsDialog).toContainText(
        "This integration does not provide setup actions.",
      );
      await actionsDialog.getByRole("button", { name: "Close dialog" }).click();
      await page.getByRole("button", { name: "Use for charge payments" }).click();
      await expect.poll(() => api.mutations).toContain(
        "integration.payment_gateway.select",
      );
      await expect(page.getByText("Active for charges")).toBeVisible();
      await integrationSwitch.click();
      await expect.poll(() => api.mutations).toContain("integration.disable");
      await expect(integrationSwitch).toHaveAttribute("aria-checked", "false");
      await integrationSwitch.click();
      await expect.poll(() => api.mutations).toContain("integration.enable");
      await expect(integrationSwitch).toHaveAttribute("aria-checked", "true");
    });

    await scenario.step("edit organization details, follow the plugins move and post in the site forum", async () => {
      await page.goto(`${tenant}/admin/organization`);
      await expect(
        page.getByRole("heading", { name: "General details" }),
      ).toBeVisible();
      await expect(page.getByLabel("Organization URL")).toHaveValue("harbour");
      await page
        .getByLabel("Description")
        .fill("Residential and shared operations across Lagos");
      await page.getByRole("button", { name: "Save organization" }).click();
      await expect.poll(() => api.mutations).toContain("organization.update");
      await expect(page.getByRole("status")).toContainText("Organization saved.");

      await page.goto(`${tenant}/admin/plugins`);
      await journey.expectUrl(/\/organization\/plugins\/?$/);
      await journey.expectHeading("Plugins");
      await journey.expectText("No plugins installed yet");

      await page.goto(`${tenant}/admin/forums`);
      await journey.expectHeading("Community forum");
      await journey.expectText("Water shutdown on Friday");
      await page.getByRole("button", { name: "Start a discussion" }).click();
      const topicDialog = page.getByRole("dialog", { name: "Start a discussion" });
      await topicDialog.getByLabel("Discussion title").fill("Parking bay cleaning");
      await topicDialog
        .getByLabel("Your message")
        .fill("Bays will be cleaned on Saturday morning.");
      await topicDialog.getByRole("button", { name: "Publish discussion" }).click();
      await expect.poll(() => api.mutations).toContain("site.forum.topic.create");
      await journey.expectUrl(/\/admin\/forums\/topic\/forum-topic-2\/?$/);
      await journey.expectHeading("Parking bay cleaning");
      await page
        .getByPlaceholder("Share your thoughts or ask a question…")
        .fill("Thank you for keeping the building tidy.");
      await page.getByRole("button", { name: "Post reply" }).click();
      await expect.poll(() => api.mutations).toContain("site.forum.reply");
      await journey.expectText("Thank you for keeping the building tidy.");

      await page.goto(`${tenant}/admin/gates/simulator`);
      await expect(page.getByText("Technical tool unavailable")).toBeVisible();
      await journey.expectText(
        "The access-control simulator is enabled only in authorized technical environments.",
      );
    });
  });
});
