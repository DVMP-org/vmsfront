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
    await expect(pending).toContainText(
      "No household relationships are awaiting review.",
    );
    await expect(
      page.getByRole("heading", { name: "Occupancy breakdown" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Resource pulse" }),
    ).toBeVisible();

    const viewport = page.viewportSize();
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
});
