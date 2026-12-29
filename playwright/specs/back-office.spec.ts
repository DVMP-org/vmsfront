import { expect, test } from "../fixtures/test";

const operator = {
  id: "operator-test-1",
  email: "operator@example.invalid",
  display_name: "Amina Bello",
  role: "platform_owner",
};

const organization = {
  id: "organization-test-1",
  name: "Harbor Cooperative",
  slug: "harbor-cooperative",
  status: "active",
  created_at: "2026-12-20T08:00:00.000Z",
  owner: {
    user_id: "user-test-1",
    display_name: "Amina Bello",
    email: "amina@example.invalid",
  },
  plan: { name: "Community", status: "active" },
  site_count: 1,
  enabled_modules: ["maintenance", "communication"],
};

test("Back Office operator reviews an organization and suspends a user", async ({
  page,
  scenario,
}) => {
  const mutations: Array<{ method: string; url: string; body: unknown }> = [];
  await page.route("**/back-office/api/session", (route) =>
    route.fulfill({ json: { admin: operator } }),
  );
  await page.route("**/back-office/api/status", (route) =>
    route.fulfill({ json: { status: "ready", required: [] } }),
  );
  await page.route("**/back-office/api/organizations?**", (route) =>
    route.fulfill({
      json: { data: [organization], total: 1, page: 1, page_size: 25 },
    }),
  );
  await page.route(
    "**/back-office/api/organizations/organization-test-1",
    (route) =>
      route.fulfill({
        json: {
          organization,
          sites: [
            {
              id: "site-test-1",
              name: "Harbor One",
              slug: "harbor-one",
              status: "active",
              use_case: "residential",
              modules: [
                { key: "maintenance", label: "Maintenance", enabled: true },
                { key: "communication", label: "Communication", enabled: true },
              ],
              installed_plugins: [
                {
                  plugin_id: "work-management",
                  version: "0.4.2",
                  status: "installed",
                },
              ],
              activations: [{ plugin_id: "work-management", status: "active" }],
            },
          ],
          users: [
            {
              id: "user-test-1",
              display_name: "Amina Bello",
              email: "amina@example.invalid",
              is_active: true,
              is_owner: true,
              joined_at: "2026-12-20T08:00:00.000Z",
            },
          ],
          feature_flags: [
            {
              key: "plugin_slots",
              name: "Plugin slots",
              description:
                "Show server-declared plugin slots in mobile workspaces.",
              enabled: true,
            },
            {
              key: "push",
              name: "Push notifications",
              description:
                "Let devices register for and receive push notifications.",
              enabled: true,
            },
          ],
        },
      }),
  );
  await page.route("**/back-office/api/users?**", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: "user-test-1",
            display_name: "Amina Bello",
            email: "amina@example.invalid",
            is_active: true,
            email_verified_at: "2026-12-20T08:00:00.000Z",
            created_at: "2026-12-20T08:00:00.000Z",
            organization_memberships: [
              {
                id: organization.id,
                name: organization.name,
                slug: organization.slug,
                is_active: true,
                role_codes: ["super-admin"],
              },
            ],
          },
        ],
        total: 1,
        page: 1,
        page_size: 25,
      },
    }),
  );
  await page.route(
    "**/back-office/api/users/user-test-1/status",
    async (route) => {
      mutations.push({
        method: route.request().method(),
        url: route.request().url(),
        body: route.request().postDataJSON(),
      });
      await route.fulfill({
        json: {
          id: "user-test-1",
          is_active: false,
          reason: "Operator verified account compromise.",
        },
      });
    },
  );

  await page.goto("/back-office/");
  await expect(
    page.getByRole("heading", { name: "Organizations", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Harbor Cooperative.*Amina Bello/ }),
  ).toBeVisible();
  await scenario.step(
    "Open organization detail and review modules and plugins",
    async () => {
      const organizationButton = page.getByRole("button", {
        name: "Harbor Cooperative",
      });
      if (page.viewportSize()?.width && page.viewportSize()!.width <= 650) {
        await organizationButton.focus();
        await organizationButton.press("Enter");
      } else {
        await organizationButton.click();
      }
      await expect(
        page.getByRole("heading", { name: "Harbor Cooperative", level: 2 }),
      ).toBeVisible();
      await expect(
        page.getByText("Maintenance", { exact: true }),
      ).toBeVisible();
      await expect(page.getByText(/work-management/).first()).toBeVisible();
      await page.keyboard.press("Escape");
    },
  );
  await scenario.step("Review the user directory", async () => {
    await page.getByRole("link", { name: "Users" }).click();
    await expect(
      page.getByRole("heading", { name: "Users", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("row", { name: /Amina Bello.*amina@example.invalid/ }),
    ).toBeVisible();
    await expect(
      page.getByText("Harbor Cooperative", { exact: true }),
    ).toBeVisible();
    const suspendUserButton = page.getByRole("button", {
      name: "Suspend user",
    });
    if (page.viewportSize()?.width && page.viewportSize()!.width <= 650) {
      await suspendUserButton.focus();
      await suspendUserButton.press("Enter");
    } else {
      await suspendUserButton.click();
    }
    const statusDialog = page.getByRole("dialog", { name: "Suspend user" });
    await statusDialog
      .getByLabel("Reason")
      .fill("Operator verified account compromise.");
    const confirmSuspend = statusDialog.getByRole("button", {
      name: "Suspend user",
    });
    if (page.viewportSize()?.width && page.viewportSize()!.width <= 650) {
      await confirmSuspend.focus();
      await confirmSuspend.press("Enter");
    } else {
      await confirmSuspend.click();
    }
    await expect(page.getByRole("status")).toContainText("User status updated");
    expect(mutations.at(-1)?.method).toBe("PATCH");
    expect(mutations.at(-1)?.body).toEqual({
      is_active: false,
      reason: "Operator verified account compromise.",
    });
  });
});

test("an unauthenticated operator gets a dedicated OIDC sign-in page", async ({
  page,
  scenario,
}) => {
  await page.route("**/back-office/api/session", (route) =>
    route.fulfill({
      status: 401,
      json: { detail: "Sign in to use Back Office." },
    }),
  );
  await page.route("**/back-office/api/auth/oidc/status", (route) =>
    route.fulfill({ json: { configured: false, provider_name: null } }),
  );

  await page.goto("/back-office/");
  await expect(page).toHaveURL(/\/back-office\/login\/?$/);
  await expect(
    page.getByRole("heading", { name: "Sign in to Back Office", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /continue with/i }),
  ).toBeDisabled();
  await expect(
    page.getByText(/OIDC provider is not configured/i),
  ).toBeVisible();
  await scenario.capture("OIDC provider setup required");
});
