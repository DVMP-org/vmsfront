import type { BrowserContext, Page } from "@playwright/test";

import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

const assignment = {
  id: "assignment-rent-e2e",
  charge_definition_id: "definition-rent-e2e",
  charge_definition: {
    id: "definition-rent-e2e",
    site_id: "site-harbour",
    name: "Quarterly rent",
    description: null,
    amount: "660000.00",
    currency: "NGN",
    recurrence: "quarterly",
    is_active: true,
  },
  target_place: { id: "place-harbour", name: "Harbour Court — Unit 1" },
  current_responsibility: {
    responsible_party: { id: "party-e2e", display_name: "Ada Okafor" },
  },
  outstanding_amount: "165000.00",
  next_due_date: "2026-12-20T09:00:00Z",
  schedule_count: 12,
  open_schedule_count: 3,
  status: "active",
  target_place_group_name: null,
};

async function openFinancePage(
  context: BrowserContext,
  page: Page,
  useCase: "residential" | "commercial",
  path: string,
  width: 320 | 390,
) {
  await installCanonicalApi(page, { useCase, assignments: [assignment] });
  const tenant = await seedSession(context, { useCase });
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${tenant}${path}?site_id=site-harbour`);
  return page;
}

test.describe("@canonical mobile finance assignment summaries", () => {
  test("residential cards retain collection, balance, schedules and action at 320px", async ({
    context,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await openFinancePage(
      context,
      page,
      "residential",
      "/admin/residential/finance",
      320,
    );

    const summaries = page.getByRole("list", {
      name: "Residential charge assignments row summaries",
    });
    await expect(summaries).toBeVisible();
    await expect(summaries).toContainText("Quarterly rent");
    await expect(summaries).toContainText("Ada Okafor");
    await expect(summaries).toContainText("Outstanding");
    await expect(summaries).toContainText(/NGN\s*165,000/);
    await expect(summaries).toContainText("3 open");
    await expect(summaries).toContainText(/Next.*Dec 20, 2026/);
    await expect(
      summaries.getByRole("link", { name: "Open assignment" }),
    ).toHaveAttribute(
      "href",
      "/admin/charges/assignments/assignment-rent-e2e/",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });

  test("residential cards retain key details at 390px", async ({
    context,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await openFinancePage(
      context,
      page,
      "residential",
      "/admin/residential/finance",
      390,
    );

    const summaries = page.getByRole("list", {
      name: "Residential charge assignments row summaries",
    });
    await expect(summaries).toContainText("3 open");
    await expect(
      summaries.getByRole("link", { name: "Open assignment" }),
    ).toBeVisible();
  });

  test("commercial cards retain collection, balance, due date and action at 320px", async ({
    context,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await openFinancePage(
      context,
      page,
      "commercial",
      "/admin/commercial/charges",
      320,
    );

    const summaries = page.getByRole("list", {
      name: "Commercial charge assignments row summaries",
    });
    await expect(summaries).toBeVisible();
    await expect(summaries).toContainText("Quarterly rent");
    await expect(summaries).toContainText("Ada Okafor");
    await expect(summaries).toContainText("Outstanding");
    await expect(summaries).toContainText(/NGN\s*165,000/);
    await expect(summaries).toContainText(/Dec 20, 2026/);
    await expect(summaries).toContainText("Active");
    await expect(
      summaries.getByRole("link", { name: "Open assignment" }),
    ).toHaveAttribute(
      "href",
      "/admin/charges/assignments/assignment-rent-e2e/",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });

  test("commercial cards retain key details at 390px", async ({
    context,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await openFinancePage(
      context,
      page,
      "commercial",
      "/admin/commercial/charges",
      390,
    );

    const summaries = page.getByRole("list", {
      name: "Commercial charge assignments row summaries",
    });
    await expect(summaries).toContainText("Outstanding");
    await expect(summaries).toContainText(/Dec 20, 2026/);
    await expect(
      summaries.getByRole("link", { name: "Open assignment" }),
    ).toBeVisible();
  });

  test("residential empty state explains there are no assignments at 320px", async ({
    context,
    page,
    scenario,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await installCanonicalApi(page, {
      useCase: "residential",
      assignments: [],
    });
    const tenant = await seedSession(context, { useCase: "residential" });
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(`${tenant}/admin/residential/finance?site_id=site-harbour`);

    await expect(
      page.getByRole("heading", { name: "Charge assignments" }),
    ).toBeVisible();
    const summaries = page.getByRole("list", {
      name: "Residential charge assignments row summaries",
    });
    await expect(
      summaries.getByText("No residential charge assignments match this Site."),
    ).toBeVisible();
    await expect(
      summaries.getByRole("link", { name: "Open assignment" }),
    ).toHaveCount(0);
    await scenario.capture("empty-finance-register");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });

  test("search empty state can be cleared at 390px", async ({
    context,
    page,
    scenario,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await openFinancePage(
      context,
      page,
      "commercial",
      "/admin/commercial/charges",
      390,
    );
    const rows = page.getByRole("list", {
      name: "Commercial charge assignments row summaries",
    });
    await expect(rows).toContainText("Quarterly rent");
    await page
      .getByRole("textbox", {
        name: "Search charges, spaces or responsible parties",
      })
      .fill("no matching charge");
    await expect(
      rows.getByText("Nothing matches the current search and filters."),
    ).toBeVisible();
    await scenario.capture("filtered-empty-finance-register");
    await page
      .getByRole("textbox", {
        name: "Search charges, spaces or responsible parties",
      })
      .fill("");
    await expect(rows).toContainText("Quarterly rent");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });

  test("a permission error is clear and can be retried at 320px", async ({
    context,
    page,
    scenario,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    await installCanonicalApi(page, {
      useCase: "commercial",
      assignments: [assignment],
    });
    const tenant = await seedSession(context, { useCase: "commercial" });
    await page.setViewportSize({ width: 320, height: 844 });
    await page.route(
      `${vmsConfig.apiOrigin}/admin/charges/assignments**`,
      async (route) =>
        route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "You do not have permission to view charge assignments.",
          }),
        }),
    );
    await page.goto(`${tenant}/admin/commercial/charges?site_id=site-harbour`);

    await expect(
      page.getByText("You do not have permission to view charge assignments."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    await scenario.capture("finance-register-permission-error");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
});
