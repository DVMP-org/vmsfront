import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test.describe("@canonical @pwa", () => {
  test("shows the workspace API error instead of an offline page when the network is available", async ({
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
    await expect(page.getByText(/you’re offline|you're offline/i)).toHaveCount(
      0,
    );
  });

  test("keeps PWA installation assets and publishes the offline fallback", async ({
    page,
  }) => {
    await page.goto("/auth/login");

    const manifestResponse = await page.request.get("/manifest.webmanifest");
    expect(manifestResponse.ok()).toBe(true);
    expect((await manifestResponse.json()).display).toBe("standalone");

    const offlinePageResponse = await page.request.get("/offline.html");
    expect(offlinePageResponse.ok()).toBe(true);
    expect(await offlinePageResponse.text()).toContain("You're offline");
  });

  test("shows an offline fallback for a new navigation without caching workspace data", async ({
    context,
    page,
    scenario,
  }) => {
    const testOrigin = new URL("http://localhost");
    testOrigin.port = process.env.E2E_WEB_PORT || "3106";
    await page.goto(`${testOrigin.origin}/auth/login/`);
    await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) {
        throw new Error(
          "The browser did not expose service workers for localhost",
        );
      }
      await navigator.serviceWorker.ready;
      if (navigator.serviceWorker.controller) return;
      await new Promise<void>((resolve) => {
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          {
            once: true,
          },
        );
      });
    });

    await context.setOffline(true);
    try {
      const response = await page.goto(`${testOrigin.origin}/offline-check/`);
      expect(response?.status()).toBe(200);
      await expect(
        page.getByRole("heading", { name: "You're offline" }),
      ).toBeVisible();
      await expect(
        page.getByText(
          /account data stays protected and isn't stored on this device/i,
        ),
      ).toBeVisible();
      expect(new URL(page.url()).pathname).toBe("/offline-check/");
      await scenario.step("offline navigation fallback", async () => {
        await expect(
          page.getByRole("button", { name: "Try again" }),
        ).toBeVisible();
      });
    } finally {
      await context.setOffline(false);
    }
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
      const installEvent = new Event("beforeinstallprompt", {
        cancelable: true,
      });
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
    await expect(
      prompt.getByRole("button", { name: "Install app" }),
    ).toBeVisible();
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

    await prompt
      .getByRole("button", { name: "Dismiss install prompt" })
      .click();
    await expect(prompt).toHaveCount(0);
    expect(api.mutations).toContain("user.pwa_install_prompt.dismiss");

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Workspaces", exact: true }),
    ).toBeVisible();
    await page.evaluate(() => {
      const installEvent = new Event("beforeinstallprompt", {
        cancelable: true,
      });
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
