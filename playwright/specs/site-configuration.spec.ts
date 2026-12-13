import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test.describe("@canonical Site configuration", () => {
  test("uses top tabs and saves Site notification preferences", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, { role: "admin", useCase: "hospitality" });
    const tenant = await seedSession(context, { useCase: "hospitality" });

    await page.goto(`${tenant}/admin/site/configuration`);

    await expect(
      page.getByRole("heading", { name: "Harbour Court" }),
    ).toBeVisible();
    const settingsNav = page.getByRole("tablist", {
      name: "Site configuration sections",
    });
    await expect(
      settingsNav.getByRole("tab", { name: "Gates & checkpoints" }),
    ).toBeVisible();
    await expect(
      settingsNav.getByRole("tab", { name: "Policies" }),
    ).toBeVisible();
    await expect(
      settingsNav.getByRole("tab", { name: "General" }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByRole("link", { name: "Edit property details" }),
    ).toHaveCount(0);

    await scenario.step("review credential formats", async () => {
      await settingsNav.getByRole("tab", { name: "Credential prefixes" }).click();
      await expect(
        page.getByRole("textbox", { name: "Visitor invitation prefix" }),
      ).toBeVisible();
      await expect(page.getByText(/Example: INV-123456/)).toBeVisible();
    });

    await scenario.step("open notification settings", async () => {
      await settingsNav.getByRole("tab", { name: "Notifications" }).click();
      await expect(
        page.getByRole("heading", { name: "Notification preferences" }),
      ).toBeVisible();
      await expect(page).toHaveURL(/tab=notifications/);
    });

    await scenario.step("save an operational notification preference", async () => {
      await page
        .getByRole("checkbox", { name: /Weekly operations summary/ })
        .check();
      await page
        .getByRole("button", { name: "Save notification preferences" })
        .click();
      await expect(
        page.getByRole("status").filter({ hasText: "Notification preferences saved." }),
      ).toBeVisible();
    });
  });

  test("keeps the compact section navigation within a mobile viewport", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "admin", useCase: "hospitality" });
    const tenant = await seedSession(context, { useCase: "hospitality" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${tenant}/admin/site/configuration`);

    await expect(
      page.getByRole("heading", { name: "Harbour Court" }),
    ).toBeVisible();
    await expect(
      page.getByRole("tablist", { name: "Site configuration sections" })
        .getByRole("tab", { name: "General" }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      )
      .toBe(true);
  });
});
