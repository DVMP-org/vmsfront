import { expect, test } from "@playwright/test";

import {
  installCanonicalApi,
  seedSession,
} from "../fixtures/canonical-api";
import { AuthPage } from "../pages/AuthPage";

test.describe("@canonical authentication", () => {
  test("login resolves through organizations and logout returns to auth", async ({
    page,
  }) => {
    await installCanonicalApi(page, { emptyOrganizations: true });
    const auth = new AuthPage(page);

    await auth.openLogin();
    await auth.login();
    await expect(page).toHaveURL(/\/organizations\/?$/);
    await expect(page.getByText("No organizations yet")).toBeVisible();
    await auth.logout();
  });

  test("invalid credentials stay on login and expose the API error", async ({
    page,
  }) => {
    await installCanonicalApi(page, {
      loginError: "Email or password is incorrect.",
    });
    const auth = new AuthPage(page);
    await auth.openLogin();
    await auth.login("wrong@example.com", "wrong-password", {
      seedCookie: false,
    });
    await expect(page).toHaveURL(/\/auth\/login\/?$/);
    await expect(
      page.getByRole("main").getByRole("alert"),
    ).toContainText(/email or password is incorrect/i);
  });

  test("authenticated tenant deep link preserves the requested route", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/admin/properties`);
    await expect(page).toHaveURL(/\/admin\/properties\/?$/);
    await expect(page.getByRole("heading", { name: "Properties" })).toBeVisible();
  });
});
