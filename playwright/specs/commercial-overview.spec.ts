import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

const commercialPlaces = [
  {
    id: "place-commercial-building",
    site_id: "site-harbour",
    parent_id: null,
    name: "Suite 4B",
    slug: "suite-4b",
    kind: "unit",
    building_type: "office",
    use_case: "commercial",
    address: "19 Marina Road, Lagos",
    is_active: true,
    updated_at: "2026-11-08T04:20:00Z",
    ancestors: [],
    children: [],
  },
];

async function installCommercialOverviewApi(
  page: Parameters<typeof installCanonicalApi>[0],
) {
  await installCanonicalApi(page, {
    role: "admin",
    useCase: "commercial",
    places: commercialPlaces,
  });
  await page.route(`${vmsConfig.apiOrigin}/admin/maintenance**`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          items: [],
          page: 1,
          page_size: 100,
          total: 0,
          total_pages: 0,
          has_next: false,
          has_previous: false,
        },
      }),
    }),
  );
  await page.route(`${vmsConfig.apiOrigin}/admin/contractors**`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          items: [],
          page: 1,
          page_size: 100,
          total: 0,
          total_pages: 0,
          has_next: false,
          has_previous: false,
        },
      }),
    }),
  );
}

async function expectCommercialOverviewPanels(
  page: Parameters<typeof installCanonicalApi>[0],
) {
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
}

test.describe("@canonical @commercial Site Admin overview", () => {
  test("shows operational panels as responsive report sections", async ({
    context,
    page,
  }) => {
    await installCommercialOverviewApi(page);
    const tenant = await seedSession(context, { useCase: "commercial" });

    await page.goto(`${tenant}/admin`);
    await expectCommercialOverviewPanels(page);

    const occupancy = page.getByRole("region", {
      name: "Occupancy by building",
    });
    await occupancy.scrollIntoViewIfNeeded();
    await expect(occupancy).toBeVisible();
  });

  test("shows two operating metric columns at 390px", async ({
    context,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await page.setViewportSize({ width: 390, height: 844 });
    await installCommercialOverviewApi(page);
    const tenant = await seedSession(context, { useCase: "commercial" });

    await page.goto(`${tenant}/admin`);

    const metrics = page.getByRole("region", {
      name: "Commercial operating summary",
    });
    await expect(metrics).toBeVisible();
    await expectCommercialOverviewPanels(page);
    const firstMetric = metrics.locator(":scope > div").first();
    expect(
      await metrics.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/)
            .length,
      ),
    ).toBe(2);
    expect(
      await firstMetric
        .locator("dd")
        .first()
        .locator("span")
        .first()
        .evaluate((element) => getComputedStyle(element).fontSize),
    ).toBe("22px");
    expect(
      await firstMetric.evaluate(
        (element) => getComputedStyle(element).padding,
      ),
    ).toBe("12px");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });

  test("keeps the operating summary single-column at 320px", async ({
    context,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await page.setViewportSize({ width: 320, height: 844 });
    await installCommercialOverviewApi(page);
    const tenant = await seedSession(context, { useCase: "commercial" });

    await page.goto(`${tenant}/admin`);

    const metrics = page.getByRole("region", {
      name: "Commercial operating summary",
    });
    await expect(metrics).toBeVisible();
    await expectCommercialOverviewPanels(page);
    const firstMetric = metrics.locator(":scope > div").first();
    expect(
      await metrics.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/)
            .length,
      ),
    ).toBe(1);
    expect(
      await firstMetric
        .locator("dd")
        .first()
        .locator("span")
        .first()
        .evaluate((element) => getComputedStyle(element).fontSize),
    ).toBe("26px");
    expect(
      await firstMetric.evaluate(
        (element) => getComputedStyle(element).padding,
      ),
    ).toBe("16px");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });

  test("preserves metric density on desktop", async ({
    context,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium");
    await installCommercialOverviewApi(page);
    const tenant = await seedSession(context, { useCase: "commercial" });

    await page.goto(`${tenant}/admin`);

    const metrics = page.getByRole("region", {
      name: "Commercial operating summary",
    });
    await expect(metrics).toBeVisible();
    await expectCommercialOverviewPanels(page);
    const firstMetric = metrics.locator(":scope > div").first();
    expect(
      await metrics.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/)
            .length,
      ),
    ).toBe(4);
    expect(
      await firstMetric
        .locator("dd")
        .first()
        .locator("span")
        .first()
        .evaluate((element) => getComputedStyle(element).fontSize),
    ).toBe("26px");
    expect(
      await firstMetric.evaluate(
        (element) => getComputedStyle(element).padding,
      ),
    ).toBe("20px");
  });
});
