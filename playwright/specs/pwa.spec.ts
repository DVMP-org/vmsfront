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

  test("shows a compact install prompt that can be dismissed", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/setup/first-site`);
    await expect(
      page.getByRole("heading", { name: "Workspaces", exact: true }),
    ).toBeVisible();

    await page.evaluate(() => {
      const installEvent = new Event("beforeinstallprompt", { cancelable: true });
      Object.defineProperties(installEvent, {
        prompt: { value: async () => undefined },
        userChoice: {
          value: Promise.resolve({ outcome: "dismissed", platform: "web" }),
        },
      });
      window.dispatchEvent(installEvent);
    });

    const prompt = page.getByRole("complementary", { name: "Install Enfold" });
    await expect(prompt).toBeVisible();
    await expect(prompt.getByRole("button", { name: "Install app" })).toBeVisible();
    const viewport = page.viewportSize();
    const bounds = await prompt.boundingBox();
    expect(viewport).not.toBeNull();
    expect(bounds).not.toBeNull();
    expect(bounds!.height).toBeLessThan(80);
    expect(bounds!.width).toBeLessThanOrEqual(viewport!.width - 16);
    const supportingCopy = prompt.getByText("Quick access to your workspace");
    if (viewport!.width < 640) {
      await expect(supportingCopy).toBeHidden();
    } else {
      await expect(supportingCopy).toBeVisible();
    }

    await scenario.step("compact install prompt", async () => {
      await expect(prompt).toBeVisible();
    });

    await prompt.getByRole("button", { name: "Dismiss install prompt" }).click();
    await expect(prompt).toHaveCount(0);
    expect(api.mutations).toContain("user.pwa_install_prompt.dismiss");

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Workspaces", exact: true }),
    ).toBeVisible();
    await page.evaluate(() => {
      const installEvent = new Event("beforeinstallprompt", { cancelable: true });
      Object.defineProperties(installEvent, {
        prompt: { value: async () => undefined },
        userChoice: {
          value: Promise.resolve({ outcome: "dismissed", platform: "web" }),
        },
      });
      window.dispatchEvent(installEvent);
    });
    await expect(prompt).toHaveCount(0);
  });
});
