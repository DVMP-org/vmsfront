import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

test.describe("@canonical @assistant Site assistant panel", () => {
  test("loads the dedicated Site assistant route", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/admin/ai-assistant`);

    await scenario.step("Load the dedicated assistant page", async () => {
      await expect(
        page.getByRole("heading", { name: "VMS assistant" }),
      ).toBeVisible();
      await expect(page.getByRole("textbox", { name: "Message" })).toBeVisible();
      await expect(
        page.getByText("296 of 300 requests", { exact: false }),
      ).toBeVisible();
      await expect(
        page.getByText("The assistant can read records only.", { exact: false }),
      ).toBeVisible();
    });
  });

  test("opens, answers a read-only question, and closes beside the Site page", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);
    await page.route(`${vmsConfig.apiOrigin}/admin/ai-assistant/chat`, async (route) => {
      const request = route.request();
      expect(request.method()).toBe("POST");
      expect(request.headers()["x-site"]).toBe("site-harbour");
      const body = request.postDataJSON() as {
        conversation_id: string | null;
        message: string;
      };
      expect(body.message).toBe("How do invitations work?");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            conversation_id: "conversation-e2e",
            answer: "Invitations are managed from the selected Site.",
            sources: ["knowledge/invitations.md"],
            tool_runs: [],
          },
        }),
      });
    });

    await page.goto(`${tenant}/admin`);
    await expect(
      page.getByRole("link", { name: "Buildings & spaces" }).first(),
    ).toBeVisible();
    const assistantButton = page.locator(
      'button[aria-controls="workspace-assistant-panel"]',
    );
    await expect(assistantButton).toBeVisible();

    await scenario.step("Open the assistant panel", async () => {
      await assistantButton.click();
      await expect(assistantButton).toHaveAttribute("aria-expanded", "true");
      await expect(
        page.getByRole("complementary", { name: "VMS assistant" }),
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Workspace navigation" }),
      ).toHaveCount(0);
    });

    await scenario.step("Ask a read-only Site question", async () => {
      await page.getByRole("textbox", { name: "Message" }).fill(
        "How do invitations work?",
      );
      await page.getByRole("button", { name: "Send" }).click();
      await expect(
        page.getByText("Invitations are managed from the selected Site."),
      ).toBeVisible();
    });

    await scenario.step("Close the panel and return to the Site page", async () => {
      await page.getByRole("button", { name: "Close assistant" }).click();
      await expect(assistantButton).toHaveAttribute("aria-expanded", "false");
      await expect(
        page.getByRole("complementary", { name: "VMS assistant" }),
      ).toHaveCount(0);
    });
  });

  test("opens a full-screen conversation in a narrow viewport", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${tenant}/admin`);

    await expect(
      page.getByRole("link", { name: "Buildings & spaces" }).first(),
    ).toBeVisible();
    const assistantButton = page.locator(
      'button[aria-controls="workspace-assistant-panel"]',
    );

    await scenario.step("Open the mobile assistant dialog", async () => {
      await assistantButton.click();
      await expect(
        page.getByRole("dialog", { name: "VMS assistant" }),
      ).toBeVisible();
      await expect(
        page.getByRole("textbox", { name: "Message" }),
      ).toBeVisible();
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        )
        .toBe(true);
    });

    await scenario.step("Close the mobile conversation", async () => {
      await page.getByRole("button", { name: "Close panel" }).click();
      await expect(
        page.getByRole("dialog", { name: "VMS assistant" }),
      ).toHaveCount(0);
      await expect(assistantButton).toHaveAttribute("aria-expanded", "false");
    });
  });

  test("hides the entry when server module availability is blocked", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      assistant: { available: false, reason: "module_disabled" },
    });
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/admin`);

    await expect(
      page.getByRole("link", { name: "Buildings & spaces" }).first(),
    ).toBeVisible();
    await expect(
      page.locator('button[aria-controls="workspace-assistant-panel"]'),
    ).toHaveCount(0);
  });
});
