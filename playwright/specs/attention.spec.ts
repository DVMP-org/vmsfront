import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test.describe("@canonical @attention the attention board", () => {
  test("dashboard panel opens the dedicated board and filters it", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);

    await page.goto(`${tenant}/admin`);
    const panel = page.getByRole("region", { name: "Attention required" });
    await expect(panel).toContainText("4 open");
    await expect(panel).toContainText("Charge past due");
    // The fixture returns three Billing items and the collapsed panel shows one.
    await expect(panel).toContainText("2 more in Billing");

    // The wide resource chart shares the row with the attention panel.
    await expect(
      page.getByRole("region", { name: "Resource pulse" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Checkpoint decisions" }),
    ).toBeVisible();

    await panel
      .getByRole("link", { name: "Open attention board" })
      .click();

    await expect(page).toHaveURL(/\/admin\/attention\/?(?:\?[^#]*)?$/);
    await expect(
      page.getByRole("heading", { name: "Attention board" }),
    ).toBeVisible();
    const billing = page.getByRole("region", { name: "Billing" });
    await expect(billing).toContainText("Charge past due");
    await expect(
      page.getByRole("region", { name: "Maintenance" }),
    ).toContainText("Maintenance past due");

    await page.getByRole("button", { name: /^Billing/ }).click();
    await expect(page).toHaveURL(/kind=billing/);
    await expect(
      page.getByRole("region", { name: "Maintenance" }),
    ).toHaveCount(0);

    await page.getByLabel("Search attention items").fill("no such item");
    await expect(page.getByText("No items match this view")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(billing).toBeVisible();
  });

  test("dashboard header opens the attention board directly", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);

    await page.goto(`${tenant}/admin`);
    await page.getByRole("link", { name: "Attention board" }).click();

    await expect(page).toHaveURL(/\/admin\/attention\/?(?:\?[^#]*)?$/);
    await expect(
      page.getByRole("heading", { name: "Attention board" }),
    ).toBeVisible();
    await expect(page.getByText("Overdue", { exact: true })).toBeVisible();
  });
});
