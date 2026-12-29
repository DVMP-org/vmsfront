import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test.describe("@canonical Site configuration", () => {
  test("uses the labelled section selector and saves Site notification preferences", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, { role: "admin", useCase: "hospitality" });
    const tenant = await seedSession(context, { useCase: "hospitality" });

    await page.goto(`${tenant}/admin/site/configuration`);

    await expect(
      page.getByRole("heading", { name: "Site configuration" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Configure the operating capabilities and site-wide defaults used across Harbour Court.",
      ),
    ).toBeVisible();
    const section = page.getByRole("combobox", { name: "Site section" });
    await expect(section).toHaveValue("general");
    await expect(
      section.locator("option", { hasText: "Gates & checkpoints" }),
    ).toHaveCount(1);
    await expect(
      section.locator("option", { hasText: "Policies" }),
    ).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: "Edit property details" }),
    ).toHaveCount(0);

    await scenario.step("review credential formats", async () => {
      await section.selectOption("credentials");
      await expect(
        page.getByRole("textbox", { name: "Visitor invitation prefix" }),
      ).toBeVisible();
      await expect(page.getByText(/Example: INV-123456/)).toBeVisible();
    });

    await scenario.step("open notification settings", async () => {
      await section.selectOption("notifications");
      await expect(
        page.getByRole("heading", { name: "Notification preferences" }),
      ).toBeVisible();
      await expect(page).toHaveURL(/tab=notifications/);
    });

    await scenario.step(
      "save an operational notification preference",
      async () => {
        await page
          .getByRole("checkbox", { name: /Weekly operations summary/ })
          .check();
        await page
          .getByRole("button", { name: "Save notification preferences" })
          .click();
        await expect(
          page
            .getByRole("status")
            .filter({ hasText: "Notification preferences saved." }),
        ).toBeVisible();
      },
    );
  });

  test("keeps the compact section selector within a mobile viewport", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "admin", useCase: "hospitality" });
    const tenant = await seedSession(context, { useCase: "hospitality" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${tenant}/admin/site/configuration`);

    await expect(
      page.getByRole("heading", { name: "Site configuration" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Configure the operating capabilities and site-wide defaults used across Harbour Court.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Site section" }),
    ).toHaveValue("general");
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      )
      .toBe(true);
  });
});
