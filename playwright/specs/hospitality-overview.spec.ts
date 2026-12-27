import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

function stay(index: number, status: "reserved" | "checked_in") {
  const guestName = `${status === "reserved" ? "Reserved" : "Checked-in"} guest ${index}`;
  return {
    id: `stay-${status}-${index}`,
    site_id: "site-harbour",
    status,
    planned_check_in: "2027-01-02T15:00:00Z",
    planned_check_out: "2027-01-04T11:00:00Z",
    actual_check_in: status === "checked_in" ? "2027-01-02T15:00:00Z" : null,
    actual_check_out: null,
    is_overstay: false,
    notes: null,
    guests: [
      {
        id: `guest-${index}`,
        role: "primary",
        party: { id: `party-${index}`, display_name: guestName },
      },
    ],
    room_assignments: [],
    folio_summary: {
      total: "0",
      paid: "0",
      balance: "0",
      currency: "NGN",
      status: "open",
    },
  };
}

test.describe("@canonical @hospitality Site Admin overview", () => {
  test("persists the stay filter and resets pagination across reloads", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      useCase: "hospitality",
    });

    const stays = [
      ...Array.from({ length: 12 }, (_, index) => stay(index + 1, "reserved")),
      ...Array.from({ length: 12 }, (_, index) =>
        stay(index + 1, "checked_in"),
      ),
    ];
    const requestedLists: Array<{ status: string | null; page: number }> = [];
    await page.route(
      `${vmsConfig.apiOrigin}/admin/hospitality/stays**`,
      async (route) => {
        if (route.request().method() === "OPTIONS") {
          await route.fallback();
          return;
        }

        const url = new URL(route.request().url());
        const requestedPage = Number(url.searchParams.get("page") || 1);
        const status = url.searchParams.get("status");
        requestedLists.push({ status, page: requestedPage });

        const filtered = status
          ? stays.filter((item) => item.status === status)
          : stays;
        const pageSize = 10;
        const items = filtered.slice(
          (requestedPage - 1) * pageSize,
          requestedPage * pageSize,
        );
        const origin = route.request().headers().origin;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: {
            ...(origin ? { "access-control-allow-origin": origin } : {}),
            "access-control-allow-credentials": "true",
          },
          body: JSON.stringify({
            success: true,
            data: {
              items,
              page: requestedPage,
              page_size: pageSize,
              total: filtered.length,
              total_pages: Math.ceil(filtered.length / pageSize),
              has_next: requestedPage * pageSize < filtered.length,
              has_previous: requestedPage > 1,
            },
          }),
        });
      },
    );

    const tenant = await seedSession(context, { useCase: "hospitality" });
    await page.goto(
      `${tenant}/admin?stay_status=reserved&source=arrival-link&list.hospitality-stays.v=1&list.hospitality-stays.page=2`,
    );

    const status = page.getByRole("combobox", {
      name: "Filter stays by status",
    });
    const summary = page.getByRole("region", {
      name: "Hospitality operating summary",
    });
    await expect(summary).toBeVisible();
    await expect(
      summary.getByText("Reserved stays", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText("More hospitality metrics")).toBeVisible();
    const summaryDisclosure = page.locator("details", {
      hasText: "More hospitality metrics",
    });
    expect(
      await summaryDisclosure.evaluate(
        (element) => (element as HTMLDetailsElement).open,
      ),
    ).toBe(false);
    await expect(status).toHaveValue("reserved");
    await expect(
      page.locator('strong:text-is("Reserved guest 11"):visible'),
    ).toBeVisible();
    await expect
      .poll(() =>
        requestedLists.some(
          (request) => request.status === "reserved" && request.page === 2,
        ),
      )
      .toBe(true);

    await scenario.step("filter checked-in stays", async () => {
      await status.selectOption("checked_in");
      await expect(status).toHaveValue("checked_in");
      await expect(
        page.locator('strong:text-is("Checked-in guest 1"):visible'),
      ).toBeVisible();
      await expect
        .poll(() =>
          page.evaluate(() => {
            const params = new URLSearchParams(window.location.search);
            return {
              status: params.get("stay_status"),
              source: params.get("source"),
              page: params.get("list.hospitality-stays.page"),
            };
          }),
        )
        .toEqual({ status: "checked_in", source: "arrival-link", page: null });
      await page
        .getByRole("region", { name: "Stay list" })
        .scrollIntoViewIfNeeded();
    });

    await scenario.step("reload the filtered stay list", async () => {
      await page.reload();
      await expect(status).toHaveValue("checked_in");
      await expect(
        page.locator('strong:text-is("Checked-in guest 1"):visible'),
      ).toBeVisible();
      await expect
        .poll(() =>
          requestedLists.some(
            (request) => request.status === "checked_in" && request.page === 1,
          ),
        )
        .toBe(true);
      await page
        .getByRole("region", { name: "Stay list" })
        .scrollIntoViewIfNeeded();
    });
  });
});
