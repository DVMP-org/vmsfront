import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { AccessOperationsPage } from "../pages/AccessOperationsPage";

test.describe("@canonical @workflows persisted domain workflows", () => {
  test("Place creation validates the modal and updates the Site inventory", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/admin/places?site_id=site-harbour`);
    await expect(
      page.getByRole("heading", { name: "Places", exact: true }),
    ).toBeVisible();

    await scenario.step(
      "Open Add Place modal and confirm required name",
      async () => {
        await page.getByRole("button", { name: "Add Place" }).click();
        const modal = page.getByRole("dialog", { name: "Add a Place" });
        await expect(modal).toBeVisible();
        await expect(modal.getByLabel("Place name")).toBeVisible();
        await expect(
          modal.getByRole("button", { name: "Add Place" }),
        ).toBeDisabled();
      },
    );

    await scenario.step(
      "Create Place and verify it in the register",
      async () => {
        const modal = page.getByRole("dialog", { name: "Add a Place" });
        await modal.getByLabel("Place name").fill("Riverside Warehouse");
        await modal
          .getByLabel("Address", { exact: true })
          .fill("12 Riverside Way");
        await modal.getByRole("button", { name: "Add Place" }).click();
        await expect(modal).toHaveCount(0);
        const inventory = page.getByRole("region", {
          name: "Site place inventory",
        });
        await expect(
          inventory.getByRole("link", { name: "Riverside Warehouse" }),
        ).toBeVisible();
      },
    );

    expect(api.mutations).toContain("place.create");
  });

  test("Site Place details can be opened from the inventory", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/admin/places?site_id=site-harbour`);
    await expect(
      page.getByRole("heading", { name: "Places", exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: /Harbour Court/ }).click();
    await expect(page).toHaveURL(
      /\/admin\/places\/place-harbour\/?(?:\?site_id=site-harbour)?$/,
    );
    await expect(
      page.getByRole("heading", { name: "Harbour Court", exact: true }),
    ).toBeVisible();
  });

  test("Place detail opens the Party assignment modal", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.goto(
      `${tenant}/admin/places/place-harbour?site_id=site-harbour`,
    );
    await expect(
      page.getByRole("heading", { name: "Harbour Court", exact: true }),
    ).toBeVisible();
    await scenario.step("Open the Place party assignment modal", async () => {
      await page.getByRole("button", { name: "Add party" }).click();
      const modal = page.getByRole("dialog", {
        name: "Add party to this place",
      });
      await expect(modal).toBeVisible();
      await expect(modal.getByText("Existing Party")).toBeVisible();
      await expect(modal.getByText("New Party")).toBeVisible();
    });
  });

  test("Place assignment creates a Party and relationship", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.goto(
      `${tenant}/admin/places/place-harbour?site_id=site-harbour`,
    );
    await expect(
      page.getByRole("heading", { name: "Harbour Court", exact: true }),
    ).toBeVisible();

    await scenario.step("Open assignment and choose a new Party", async () => {
      await page.getByRole("button", { name: "Add party" }).click();
      const modal = page.getByRole("dialog", {
        name: "Add party to this place",
      });
      await expect(modal).toBeVisible();
      await modal.getByRole("radio", { name: "New Party" }).check();
      await modal.getByLabel("Full name").fill("Tunde Balogun");
      await modal.getByLabel("Email address").fill("tunde.e2e@example.com");
    });

    await scenario.step("Save Party assignment", async () => {
      const modal = page.getByRole("dialog", {
        name: "Add party to this place",
      });
      await modal.getByRole("button", { name: "Add party" }).click();
      await expect(modal).toHaveCount(0);
      await expect(
        page
          .getByRole("table", { name: "Place relationships" })
          .getByText("Tunde Balogun", { exact: true }),
      ).toBeVisible();
    });

    expect(api.mutations).toContain("place.person.add");
  });

  test("visitor invitation drawer exposes required-field validation", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page);
    await seedSession(context);
    const access = new AccessOperationsPage(page);

    await access.openInvitations();
    await scenario.step(
      "Open and validate the New invitation drawer",
      async () => {
        await page.getByRole("button", { name: "Create invitation" }).click();
        const drawer = page.getByRole("dialog", { name: "New invitation" });
        await expect(drawer).toBeVisible();
        await expect(drawer.getByLabel("Host Party")).toBeVisible();
        await expect(drawer.getByLabel("Destination Place")).toBeVisible();
        await expect(drawer.getByLabel("Visitor full name")).toBeVisible();
        await expect(drawer.getByLabel("Phone")).toBeVisible();
        await expect(
          drawer.getByRole("button", { name: "Create pass" }),
        ).toBeVisible();
      },
    );
    await scenario.step("Cancel the invalid invitation draft", async () => {
      await page
        .getByRole("dialog", { name: "New invitation" })
        .getByRole("button", { name: "Cancel" })
        .click();
      await expect(
        page.getByRole("dialog", { name: "New invitation" }),
      ).toHaveCount(0);
    });
  });

  test("charge creation drawer leads to a usable definition detail", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page);
    await seedSession(context);
    const access = new AccessOperationsPage(page);

    await access.openCharges();
    await scenario.step(
      "Create a charge from the sectioned drawer",
      async () => {
        await access.createCharge({
          name: "Quarterly facilities charge",
          amount: "45000",
        });
      },
    );

    expect(api.mutations).toContain("charge.definition.create");
    await expect(page).toHaveURL(/\/admin\/charges\/definitions\/charge-/);
    await expect(
      page.getByRole("heading", { name: "Quarterly facilities charge" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Assignments" }),
    ).toBeVisible();
    await expect(page.getByText(/45,000/).first()).toBeVisible();
  });

  test("charge definition summarizes activity and assignment rows", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      assignments: [
        {
          id: "charge-assignment-active",
          charge_definition_id: "charge-e2e",
          charge_definition: {
            id: "charge-e2e",
            site_id: "site-harbour",
            name: "Monthly service charge",
            amount: "25000.00",
            currency: "NGN",
            recurrence: "monthly",
            is_active: true,
          },
          target_place: { id: "place-harbour", name: "Harbour Court" },
          current_responsibility: {
            id: "charge-responsibility-active",
            responsible_party: {
              id: "party-active",
              display_name: "Maya Okafor",
            },
          },
          outstanding_amount: "37000.00",
          status: "active",
          schedule_count: 3,
          open_schedule_count: 2,
          next_due_date: "2026-12-15",
        },
        {
          id: "charge-assignment-suspended",
          charge_definition_id: "charge-e2e",
          charge_definition: {
            id: "charge-e2e",
            site_id: "site-harbour",
            name: "Monthly service charge",
            amount: "25000.00",
            currency: "NGN",
            recurrence: "monthly",
            is_active: true,
          },
          target_place: { id: "place-marina", name: "Marina House" },
          current_responsibility: null,
          outstanding_amount: "15000.00",
          status: "suspended",
          schedule_count: 2,
          open_schedule_count: 1,
          next_due_date: null,
        },
      ],
      chargeActivity: {
        definition_id: "charge-e2e",
        currency: "NGN",
        assignment_count: 2,
        active_assignment_count: 1,
        suspended_assignment_count: 1,
        ended_assignment_count: 0,
        schedule_count: 5,
        scheduled_schedule_count: 3,
        paid_schedule_count: 1,
        void_schedule_count: 1,
        partial_schedule_count: 1,
        billed_amount: "100000.00",
        paid_amount: "35000.00",
        outstanding_amount: "52000.00",
        waived_amount: "13000.00",
      },
    });
    await seedSession(context);
    const access = new AccessOperationsPage(page);

    await access.openCharges();
    await scenario.step(
      "Open a charge definition with billed history",
      async () => {
        await page
          .getByRole("link", { name: /Monthly service charge/ })
          .first()
          .click();
        await expect(page).toHaveURL(
          /\/admin\/charges\/definitions\/charge-e2e/,
        );
        await expect(
          page.getByRole("heading", { name: "Billing activity" }),
        ).toBeVisible();
        await expect(page.getByText("1 settled · 1 part-paid")).toBeVisible();
        await expect(
          page.getByText("3 scheduled (1 part-paid) · 1 paid · 1 void"),
        ).toBeVisible();
        await expect(page.getByText("NGN 35,000")).toBeVisible();
        await expect(page.getByText("NGN 52,000")).toBeVisible();
        await expect(
          page.getByRole("columnheader", { name: "Status" }),
        ).toBeVisible();
        await expect(
          page.getByRole("columnheader", { name: "Next due" }),
        ).toBeVisible();
        await expect(page.getByText("Harbour Court").first()).toBeVisible();
        await expect(page.getByText("Marina House").first()).toBeVisible();
        await expect(page.getByText("2 Places")).toBeVisible();
        await page.getByLabel("Filter by Status").selectOption("active");
        await expect(page.getByText("1 of 2 Places")).toBeVisible();
        await expect(page.getByText("Marina House")).toHaveCount(0);
      },
    );

    await scenario.step(
      "Search assignments by Place or responsible Party",
      async () => {
        const search = page.getByLabel("Search Place or responsible Party");
        await search.fill("Maya");
        await expect(page.getByText("Harbour Court").first()).toBeVisible();
        // The live count is the one that reads exactly "1 result"; the paging
        // summary beside it spells out "Showing 1 to 1 of 1 results".
        await expect(page.getByText("1 result", { exact: true })).toBeVisible();
      },
    );

    await scenario.step("Clear the assignment search", async () => {
      const search = page.getByLabel("Search Place or responsible Party");
      // "Clear search" sits beside the field; "Clear search and filters" is the
      // rail's wider reset, so the two names must be told apart exactly.
      await page
        .getByRole("button", { name: "Clear search", exact: true })
        .click();
      await expect(search).toHaveValue("");
    });
  });

  test("gate creation updates the organization gate register", async ({
    context,
    page,
  }) => {
    const api = await installCanonicalApi(page);
    await seedSession(context);
    const access = new AccessOperationsPage(page);

    await access.openGates();
    await page.getByRole("button", { name: "Create gate" }).click();
    const dialog = page.getByRole("dialog", { name: "Create gate" });
    await dialog.getByLabel("Gate name").fill("Service Gate");
    await dialog.getByRole("button", { name: "Create gate" }).click();

    const register = page.getByRole("table", { name: "Gates" });
    await expect(
      register.getByText("Service Gate", { exact: true }),
    ).toBeVisible();
    expect(api.mutations).toContain("gate.create");
  });

  test("account menu exposes avatar, search, profile and organization switching", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);

    await page.goto(`${tenant}/admin/places?site_id=site-harbour`);
    await expect(
      page.getByRole("button", { name: /open account menu for ada okafor/i }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: /open account menu for ada okafor/i })
      .click();
    await expect(page.getByText("Account settings")).toBeVisible();
    await expect(page.getByText("Switch organization")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /search enfold/i }),
    ).toBeVisible();
  });
});
