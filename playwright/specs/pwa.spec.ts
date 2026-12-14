import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test.describe("@canonical @pwa", () => {
  test("shows the workspace API error instead of an offline page", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.route("**/auth/verify", (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Synthetic service unavailable" }),
      }),
    );

    await page.goto(`${tenant}/?lobby=1`);

    await expect(
      page.getByText("Your workspaces could not be loaded"),
    ).toBeVisible();
    await expect(page.getByText(/you’re offline|you're offline/i)).toHaveCount(0);
  });

  test("keeps PWA installation assets without publishing an offline page", async ({
    page,
  }) => {
    await page.goto("/auth/login");

    const manifestResponse = await page.request.get("/manifest.webmanifest");
    expect(manifestResponse.ok()).toBe(true);
    expect((await manifestResponse.json()).display).toBe("standalone");

    const offlinePageResponse = await page.request.get("/offline.html");
    expect(offlinePageResponse.status()).toBe(404);
  });
});
