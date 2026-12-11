import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { WorkspacesPage } from "../pages/WorkspacesPage";

test.describe("@canonical @permissions management and tenant boundaries", () => {
  test("site administrator can enter the management workspace", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);

    await page.goto(`${tenant}/admin`);
    await expect(page).toHaveURL(/\/admin(?:\/places)?\/?(?:\?[^#]*)?$/);
    await expect(
      page.getByRole("link", { name: "Buildings & spaces" }),
    ).toBeVisible();
  });

  test("management workspace returns to the lobby from the logo and sidebar", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);
    const workspaces = new WorkspacesPage(page);

    await page.goto(`${tenant}/admin`);
    await expect(
      page.getByRole("link", { name: "Buildings & spaces" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Enfold workspace lobby" }).click();
    await expect(
      page.getByRole("heading", { name: "Workspaces", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/\?lobby=1$/);

    await workspaces.openManagement();
    await page.getByRole("link", { name: "All workspaces" }).click();
    await expect(
      page.getByRole("heading", { name: "Workspaces", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/\?lobby=1$/);
  });

  test("the selected organization in the switcher opens its workspace", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "admin" });
    const tenant = await seedSession(context);

    await page.goto(`${tenant}/admin`);
    await page
      .getByRole("button", { name: /Open organization switcher$/ })
      .click();
    await expect(
      page.getByText("Current organization", { exact: true }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: /^Open .+ organization workspace$/ })
      .click();

    await expect(page).toHaveURL(/\/organization\/?(?:\?[^#]*)?$/);
    await expect(
      page.getByRole("navigation", { name: "Organization navigation" }),
    ).toBeVisible();
  });

  test("occupant cannot enter management and sees no management workspace", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "occupant" });
    const tenant = await seedSession(context);
    const workspaces = new WorkspacesPage(page);

    await workspaces.open();
    await workspaces.expectManagementVisible(false);
    await page.goto(`${tenant}/admin`);
    await expect(page).toHaveURL(
      /\/organization\/?\?reason=management-required/,
    );
  });

  test("guest workspace remains personal and excludes management controls", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "guest" });
    await seedSession(context);
    const workspaces = new WorkspacesPage(page);

    await workspaces.open();
    // A guest keeps exactly one personal workspace card and no management card.
    await expect(
      page.getByRole("button", { name: /^Open .+ workspace$/ }),
    ).toHaveCount(1);
    await workspaces.expectManagementVisible(false);
  });

  test("cross-tenant organization access fails closed", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { slug: "foreign" });
    const tenant = await seedSession(context, { slug: "foreign" });
    await page.route("https://enfoldapi.to/organizations/foreign", (route) =>
      route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "You are not a member of this organization.",
        }),
      }),
    );

    await page.goto(`${tenant}/organization`);

    await expect(
      page.getByRole("heading", { name: "Access Denied" }),
    ).toBeVisible();
    await expect(page.getByText(/not a member/i)).toBeVisible();
  });

  test("inactive membership fails closed without rendering organization data", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.route("https://enfoldapi.to/organizations/me", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: [] }),
      }),
    );

    await page.goto(`${tenant}/organization`);

    await expect(
      page.getByRole("heading", { name: "Access Denied" }),
    ).toBeVisible();
  });

  test("plugins and integrations are organization-wide admin configuration", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);

    await page.goto(`${tenant}/organization/plugins`);
    await expect(
      page.getByRole("heading", { name: "Plugins", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Provider integrations/i }),
    ).toBeVisible();

    await page.goto(`${tenant}/admin/integrations`);
    await expect(
      page.getByRole("heading", { name: "Integrations", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText(/organization-wide|every active place/i).first(),
    ).toBeVisible();
  });
});
