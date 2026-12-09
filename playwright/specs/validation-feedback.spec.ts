import { expect, test } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test.describe("@canonical validation feedback", () => {
  test("maintenance API Place errors are shown on the matching control", async ({
    context,
    page,
  }, testInfo) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);

    await page.route(`${vmsConfig.apiOrigin}/admin/places/tree**`, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: "place-harbour",
              parent_id: null,
              name: "Harbour Court",
              kind: "site",
              children: [
                {
                  id: "place-unit-101",
                  parent_id: "place-harbour",
                  name: "Unit 101",
                  kind: "unit",
                  children: [],
                },
              ],
            },
          ],
        }),
      }),
    );
    await page.route(
      `${vmsConfig.apiOrigin}/admin/maintenance**`,
      async (route) => {
        if (route.request().method() === "POST") {
          await route.fulfill({
            status: 422,
            contentType: "application/json",
            body: JSON.stringify({
              message: "Please check the highlighted fields.",
              errors: { place_id: "Choose a space within this Site." },
            }),
          });
          return;
        }

        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              items: [],
              page: 1,
              page_size: 20,
              total: 0,
              total_pages: 0,
              has_next: false,
              has_previous: false,
            },
          }),
        });
      },
    );

    await page.goto(`${tenant}/admin/residential/maintenance`);
    await expect(
      page.getByRole("heading", { name: "Maintenance requests" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "New request" }).click();

    const dialog = page.getByRole("dialog", {
      name: "New resident maintenance",
    });
    await dialog.getByLabel("Space / zone").selectOption("place-unit-101");
    await dialog.getByLabel("Title").fill("Repair kitchen tap");
    await dialog
      .getByLabel("Description")
      .fill("The kitchen tap leaks and needs a replacement washer.");
    await dialog.getByRole("button", { name: "Create request" }).click();

    await expect(dialog.locator("#maintenance-space-error")).toHaveText(
      "Choose a space within this Site.",
    );
    await page.screenshot({
      path: testInfo.outputPath("maintenance-place-validation.png"),
      fullPage: true,
    });
  });
});
