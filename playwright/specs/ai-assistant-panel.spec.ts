import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

const partyPlaceId = "place-assistant-e2e";
const partyAssistantUsage = {
  period_start: "2026-12-01T00:00:00Z",
  period_end: "2027-01-01T00:00:00Z",
  requests_used: 4,
  requests_limit: 300,
  remaining_requests: 296,
  tokens_used: 12000,
  tokens_limit: 250000,
  remaining_tokens: 238000,
};
const partyPlaceContext = {
  place: {
    id: partyPlaceId,
    name: "Assisted Home",
    slug: "assisted-home",
    kind: "unit",
    is_active: true,
    site_id: "site-harbour",
    site_name: "Harbour Court",
    effective_use_case: "residential",
  },
  party: {
    id: "party-e2e",
    display_name: "Ada Okafor",
    email: vmsConfig.adminEmail,
    is_active: true,
  },
  relationships: [
    {
      id: "relationship-assistant-e2e",
      role: "resident",
      status: "active",
      place: { id: partyPlaceId },
      party: { id: "party-e2e" },
    },
  ],
  is_place_admin: false,
  guest_access_expired: false,
  effective_use_case: "residential",
  modules: ["communication", "ai_assistant"],
  maintenance_categories: [],
  site_id: "site-harbour",
  site_timezone: "Africa/Lagos",
  assistant: {
    available: true,
    reason: null,
    module: "ai_assistant",
    workspace: "place",
    principal: "party",
    module_enabled: true,
    entitled: true,
    provider_configured: true,
    usage: partyAssistantUsage,
    entitlement: {
      licensed: true,
      status: "active",
      source: "free",
      reason: null,
      plan_id: "plan-free-e2e",
      plan_name: "Free Plan",
      grace_ends_at: null,
    },
  },
};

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
        page.getByRole("heading", { name: "Enfold assistant" }),
      ).toBeVisible();
      await expect(
        page.getByRole("textbox", { name: "Message" }),
      ).toBeVisible();
      await expect(
        page.getByText("296 of 300 requests", { exact: false }),
      ).toBeVisible();
      await expect(
        page.getByText("The assistant can read records only.", {
          exact: false,
        }),
      ).toBeVisible();
    });
  });

  test("opens, answers a read-only question, and closes beside the Site page", async ({
    context,
    page,
    scenario,
  }, testInfo) => {
    const mobile = testInfo.project.name.startsWith("mobile");
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);
    await page.route(
      `${vmsConfig.apiOrigin}/admin/ai-assistant/chat`,
      async (route) => {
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
      },
    );

    await page.goto(`${tenant}/admin`);
    await expect(
      page.getByRole("link", { name: "Buildings & spaces" }).first(),
    ).toBeVisible();
    const assistantButton = page.locator(
      'button[aria-controls="workspace-assistant-panel"]',
    );
    const assistantPanel = mobile
      ? page.getByRole("dialog", { name: "Enfold assistant" })
      : page.getByRole("complementary", { name: "Enfold assistant" });
    await expect(assistantButton).toBeVisible();

    await scenario.step("Open the assistant panel", async () => {
      await assistantButton.click();
      await expect(assistantButton).toHaveAttribute("aria-expanded", "true");
      await expect(assistantPanel).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Workspace navigation" }),
      ).toHaveCount(0);
    });

    await scenario.step("Ask a read-only Site question", async () => {
      await page
        .getByRole("textbox", { name: "Message" })
        .fill("How do invitations work?");
      await page.getByRole("button", { name: "Send" }).click();
      await expect(
        page.getByText("Invitations are managed from the selected Site."),
      ).toBeVisible();
    });

    await scenario.step(
      "Close the panel and return to the Site page",
      async () => {
        await page
          .getByRole("button", {
            name: mobile ? "Close panel" : "Close assistant",
          })
          .click();
        await expect(assistantButton).toHaveAttribute("aria-expanded", "false");
        await expect(assistantPanel).toHaveCount(0);
      },
    );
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
        page.getByRole("dialog", { name: "Enfold assistant" }),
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
        page.getByRole("dialog", { name: "Enfold assistant" }),
      ).toHaveCount(0);
      await expect(assistantButton).toHaveAttribute("aria-expanded", "false");
    });
  });

  test("shows the Site assistant entry when the module is enabled but setup is incomplete", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      role: "admin",
      assistant: {
        available: false,
        reason: "provider_not_configured",
        module_enabled: true,
        entitled: true,
        provider_configured: false,
      },
    });
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/admin`);

    await expect(
      page.getByRole("link", { name: "Buildings & spaces" }).first(),
    ).toBeVisible();
    const assistantButton = page.locator(
      'button[aria-controls="workspace-assistant-panel"]',
    );
    await expect(assistantButton).toBeVisible();

    await scenario.step("Open the Site assistant setup state", async () => {
      await assistantButton.click();
      await expect(assistantButton).toHaveAttribute("aria-expanded", "true");
      await expect(
        page.getByText("AI Chat Model is not configured"),
      ).toBeVisible();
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

test.describe("@canonical @assistant Party Place assistant panel", () => {
  test("opens the assistant from the Party workspace header and sends Place-scoped chat", async ({
    context,
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, {
      role: "occupant",
      useCase: "residential",
    });
    const tenant = await seedSession(context, { useCase: "residential" });

    await page.route(
      `${vmsConfig.apiOrigin}/workspace/places/${partyPlaceId}/**`,
      async (route) => {
        const path = new URL(route.request().url()).pathname;
        const data = path.endsWith("/context")
          ? partyPlaceContext
          : path.endsWith("/announcements")
            ? []
            : undefined;
        if (data === undefined) {
          await route.fallback();
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data }),
        });
      },
    );
    await page.route(
      `${vmsConfig.apiOrigin}/workspace/places/${partyPlaceId}/ai-assistant/chat`,
      async (route) => {
        const request = route.request();
        expect(request.method()).toBe("POST");
        expect(request.headers()["x-site"]).toBe("site-harbour");
        const body = request.postDataJSON() as {
          conversation_id: string | null;
          message: string;
        };
        expect(body.message).toBe("What can I do in my home workspace?");
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              conversation_id: "conversation-place-e2e",
              answer:
                "Your home workspace lists announcements and can open the assistant.",
              sources: ["knowledge/product-overview.md"],
              tool_runs: [],
            },
          }),
        });
      },
    );

    await page.goto(`${tenant}/workspace/${partyPlaceId}/announcements`);
    await expect(
      page.getByRole("heading", { name: "Announcements" }),
    ).toBeVisible();
    const assistantButton = page.locator(
      'button[aria-controls="workspace-assistant-panel"]',
    );
    await expect(assistantButton).toBeVisible();

    await scenario.step("Open the Party workspace assistant", async () => {
      await assistantButton.click();
      await expect(assistantButton).toHaveAttribute("aria-expanded", "true");
      await expect(
        page.getByRole("dialog", { name: "Enfold assistant" }),
      ).toBeVisible();
      await expect(
        page.getByText("296 of 300 requests", { exact: false }),
      ).toBeVisible();
    });

    await scenario.step("Ask a question from the Place workspace", async () => {
      await page
        .getByRole("textbox", { name: "Message" })
        .fill("What can I do in my home workspace?");
      await page.getByRole("button", { name: "Send" }).click();
      await expect(
        page.getByText(
          "Your home workspace lists announcements and can open the assistant.",
        ),
      ).toBeVisible();
    });

    await scenario.step("Close the Party workspace assistant", async () => {
      await page.getByRole("button", { name: "Close panel" }).click();
      await expect(assistantButton).toHaveAttribute("aria-expanded", "false");
      await expect(
        page.getByRole("dialog", { name: "Enfold assistant" }),
      ).toHaveCount(0);
    });
  });
});
