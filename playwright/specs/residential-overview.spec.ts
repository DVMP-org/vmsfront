import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

const residentialPlaces = [
  {
    id: "place-residential-building",
    site_id: "site-harbour",
    parent_id: null,
    name: "Harbour Court",
    slug: "harbour-court",
    kind: "building",
    building_type: "residential",
    use_case: "residential",
    address: "19 Marina Road, Lagos",
    is_active: true,
    updated_at: "2026-11-08T04:20:00Z",
    ancestors: [],
    children: [],
  },
  {
    id: "place-residential-unit",
    site_id: "site-harbour",
    parent_id: "place-residential-building",
    name: "Flat 2B",
    slug: "flat-2b",
    kind: "unit",
    building_type: null,
    use_case: "residential",
    address: "19 Marina Road, Lagos",
    is_active: true,
    updated_at: "2026-11-08T04:20:00Z",
    ancestors: [],
    children: [],
  },
];

test.describe("@canonical @residential Site Admin overview", () => {
  test("reveals exact daily chart values and follows the visible series", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
      places: residentialPlaces,
    });
    const tenant = await seedSession(context, { useCase: "residential" });

    await page.goto(`${tenant}/admin`);

    const pulse = page.getByRole("region", { name: "Resource pulse" });
    const dataDisclosure = pulse.locator('button[aria-controls$="-data"]');
    await expect(dataDisclosure).toHaveAttribute("aria-expanded", "false");
    await scenario.step("open exact resource data", async () => {
      await dataDisclosure.click();
      await expect(dataDisclosure).toHaveAttribute("aria-expanded", "true");
    });

    const table = pulse.getByRole("table", { name: /daily resource activity/i });
    await expect(table).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Date" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "Units & places" })).toBeVisible();
    const firstDataRow = table.getByRole("row").nth(1);
    await expect(firstDataRow.getByRole("rowheader")).toHaveText("Oct 26, 2026");
    await expect(firstDataRow.locator("td").first()).toHaveText("1");

    await scenario.step("hide places from the chart and table", async () => {
      await pulse.getByRole("button", { name: "Units & places" }).click();
      await expect(table.getByRole("columnheader", { name: "Units & places" })).toHaveCount(0);
    });
  });

  test("keeps the empty household panel compact and responsive", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
      places: residentialPlaces,
    });
    const tenant = await seedSession(context, { useCase: "residential" });

    await page.goto(`${tenant}/admin`);

    const pending = page.getByRole("region", { name: "Pending households" });
    const metrics = page.getByRole("region", {
      name: "Residential operating summary",
    });
    await expect(metrics).toBeVisible();
    await expect(pending).toContainText(
      "No household relationships are awaiting review.",
    );
    await expect(
      page.getByRole("heading", { name: "Occupancy breakdown" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Resource pulse" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Unit activity" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Recent activity" }),
    ).toBeVisible();

    const viewport = page.viewportSize();
    if (viewport && viewport.width < 768) {
      await expect(
        page.getByRole("link", { name: "Open unit" }).first(),
      ).toBeVisible();
    } else {
      await expect(
        page
          .getByRole("table", { name: "Residential unit activity" })
          .getByText("Flat 2B"),
      ).toBeVisible();
    }
    if (viewport?.width === 390) {
      const metricColumns = await metrics.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length,
      );
      expect(metricColumns).toBe(2);
    }
    if (viewport && viewport.width >= 1024) {
      const pendingBox = await pending.boundingBox();
      const occupancyHeight = await page
        .getByRole("heading", { name: "Occupancy breakdown" })
        .evaluate((heading) =>
          heading.closest("section")?.getBoundingClientRect().height ?? 0,
        );

      expect(pendingBox).not.toBeNull();
      expect(pendingBox!.height).toBeLessThan(occupancyHeight);
    } else {
      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasHorizontalOverflow).toBe(false);
    }
  });

  test("keeps the operating summary single-column at 320px", async ({
    context,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await page.setViewportSize({ width: 320, height: 844 });
    await installCanonicalApi(page, {
      role: "admin",
      useCase: "residential",
      places: residentialPlaces,
    });
    const tenant = await seedSession(context, { useCase: "residential" });

    await page.goto(`${tenant}/admin`);

    const metrics = page.getByRole("region", {
      name: "Residential operating summary",
    });
    await expect(metrics).toBeVisible();
    const metricColumns = await metrics.evaluate(
      (element) =>
        getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length,
    );
    expect(metricColumns).toBe(1);

    const attention = page.getByRole("region", { name: "Attention required" });
    const pulse = page.getByRole("region", { name: "Resource pulse" });
    const [attentionBox, pulseBox] = await Promise.all([
      attention.boundingBox(),
      pulse.boundingBox(),
    ]);
    expect(attentionBox).not.toBeNull();
    expect(pulseBox).not.toBeNull();
    expect(attentionBox!.y).toBeLessThan(pulseBox!.y);

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
});
