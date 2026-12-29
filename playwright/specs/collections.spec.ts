import { expect, test } from "../fixtures/test";

import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

function makePlaces(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `place-${index + 1}`,
    site_id: "site-harbour",
    parent_id: null,
    name: `Harbour ${String(index + 1).padStart(2, "0")}`,
    slug: `harbour-${index + 1}`,
    kind: index % 2 === 0 ? "building" : "unit",
    building_type: null,
    description: `Synthetic E2E Place ${index + 1}`,
    address: `${index + 1} Marina Road`,
    leaseable: false,
    lease_rent_amount: null,
    lease_currency: "NGN",
    lease_rent_cadence: null,
    lease_deposit_amount: null,
    lease_notice_days: 30,
    lease_term_months: null,
    lease_document_ids: [],
    lease_folder_ids: [],
    is_active: index !== 3,
    updated_at: "2026-12-08T04:20:00Z",
  }));
}

function placesURL(tenant: string) {
  return `${tenant}/admin/places?site_id=site-harbour`;
}

test.describe("@canonical @collections Site Places register", () => {
  test("loads Site context and supports search, structure, status and pagination", async ({
    context,
    page,
  }) => {
    const mobile = test.info().project.name.startsWith("mobile");
    await installCanonicalApi(page, { places: makePlaces(24) });
    const tenant = await seedSession(context);
    await page.goto(placesURL(tenant));

    await expect(
      page.getByRole("heading", { name: "Places", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/at Harbour Court\./)).toBeVisible();
    const structureFilter = page.getByRole("combobox").nth(0);
    const statusFilter = page.getByRole("combobox").nth(1);
    await expect(structureFilter).toBeVisible();
    await expect(statusFilter).toBeVisible();
    await expect(
      mobile
        ? page.getByRole("list", {
            name: "Site place inventory row summaries",
          })
        : page.getByRole("table", { name: "Site place inventory" }),
    ).toBeVisible();

    const rows = () =>
      mobile
        ? page.getByRole("list", {
            name: "Site place inventory row summaries",
          })
        : page.getByRole("table", { name: "Site place inventory" });
    await page.getByRole("textbox", { name: "Search Places" }).fill("Harbour");
    await expect(rows().getByText("Harbour 01", { exact: true })).toBeVisible();
    await expect(
      page.getByText(mobile ? /Page 1 of 2/ : /Showing 1 to 20 of 24 results/i),
    ).toBeVisible();
    if (mobile) {
      await page.getByRole("button", { name: "Next page" }).click();
    } else {
      await page.getByRole("button", { name: "Page 2" }).click();
      await expect(
        page.getByRole("button", { name: "Page 2" }),
      ).toHaveAttribute("aria-current", "page");
    }
    await expect(
      page.getByText(
        mobile ? /Page 2 of 2/ : /Showing 21 to 24 of 24 results/i,
      ),
    ).toBeVisible();

    await structureFilter.selectOption("unit");
    await expect(rows().getByText("Harbour 02", { exact: true })).toBeVisible();
    await expect(rows().getByText("Harbour 01", { exact: true })).toHaveCount(
      0,
    );
    await statusFilter.selectOption("archived");
    await expect(rows().getByText("Harbour 04", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(rows().getByText("Harbour 01", { exact: true })).toBeVisible();
  });

  test("first-use Sites can add their first Place from the loaded empty state", async ({
    context,
    page,
    scenario,
  }) => {
    const mobile = test.info().project.name.startsWith("mobile");
    const api = await installCanonicalApi(page, { places: [] });
    const tenant = await seedSession(context);
    await page.goto(placesURL(tenant));
    await expect(
      page.getByRole("heading", { name: "Set up your mixed-use spaces" }),
    ).toBeVisible();
    await expect(page.getByText(/at Harbour Court\./)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add first Place" }),
    ).toBeVisible();

    await scenario.step(
      "Open Add Place modal and confirm required name",
      async () => {
        await page.getByRole("button", { name: "Add first Place" }).click();
        const modal = page.getByRole("dialog", { name: "Add a Place" });
        await expect(modal).toBeVisible();
        await expect(modal.getByLabel("Place name")).toBeVisible();
        await expect(
          modal.getByRole("button", { name: "Add Place" }),
        ).toBeDisabled();
      },
    );

    await scenario.step("Create the first Place", async () => {
      const modal = page.getByRole("dialog", { name: "Add a Place" });
      await modal.getByLabel("Place name").fill("Harbour Lobby");
      await modal.getByRole("button", { name: "Add Place" }).click();
      await expect(modal).toHaveCount(0);
      expect(api.mutations).toContain("place.create");
      await expect(
        page
          .getByRole(mobile ? "list" : "table", {
            name: mobile
              ? "Site place inventory row summaries"
              : "Site place inventory",
          })
          .getByText("Harbour Lobby", { exact: true }),
      ).toBeVisible();
    });
  });

  test("search empty state clears back to the loaded Site inventory", async ({
    context,
    page,
  }) => {
    const mobile = test.info().project.name.startsWith("mobile");
    await installCanonicalApi(page, { places: makePlaces(2) });
    const tenant = await seedSession(context);
    await page.goto(placesURL(tenant));
    await expect(
      page.getByRole("heading", { name: "Places", exact: true }),
    ).toBeVisible();

    await page
      .getByRole("textbox", { name: "Search Places" })
      .fill("not-a-place");
    await expect(
      page
        .getByText("Nothing matches the current search and filters.")
        .filter({ visible: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Clear search and filters" })
      .last()
      .click();
    const rows = mobile
      ? page.getByRole("list", {
          name: "Site place inventory row summaries",
        })
      : page.getByRole("table", { name: "Site place inventory" });
    await expect(rows.getByText("Harbour 01", { exact: true })).toBeVisible();
  });

  test("a failed refresh shows a retryable error and restores the inventory", async ({
    context,
    page,
  }) => {
    const mobile = test.info().project.name.startsWith("mobile");
    await installCanonicalApi(page, { places: makePlaces(2) });
    const tenant = await seedSession(context);

    let failed = false;
    await page.route(`${vmsConfig.apiOrigin}/admin/places*`, async (route) => {
      if (!failed) return route.fallback();
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Places are temporarily unavailable.",
        }),
      });
    });

    await page.goto(placesURL(tenant));
    const rows = mobile
      ? page.getByRole("list", {
          name: "Site place inventory row summaries",
        })
      : page.getByRole("table", { name: "Site place inventory" });
    await expect(rows.getByText("Harbour 01", { exact: true })).toBeVisible();

    failed = true;
    await page.getByRole("textbox", { name: "Search Places" }).fill("Harbour");
    await expect(
      page.getByText("Results could not be loaded", { exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText(/places are temporarily unavailable/i),
    ).toBeVisible();

    failed = false;
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(
      page.getByText("Results could not be loaded", { exact: true }),
    ).toHaveCount(0);
    await expect(rows.getByText("Harbour 01", { exact: true })).toBeVisible();
  });
});
