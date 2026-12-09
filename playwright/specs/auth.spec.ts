import { expect, test } from "../fixtures/test";

import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { AuthPage } from "../pages/AuthPage";

test.describe("@canonical authentication", () => {
  test("login resolves through organizations and logout returns to auth", async ({
    page,
  }) => {
    await installCanonicalApi(page, { emptyOrganizationIndex: true });
    const auth = new AuthPage(page);

    await auth.openLogin();
    await auth.login();
    await expect(page).toHaveURL(/\/organizations\/?$/);
    await expect(page.getByText("No organizations yet")).toBeVisible();

    await page.goto(
      `${vmsConfig.tenantURL(vmsConfig.organizationSlug)}/organization`,
    );
    await expect(page).toHaveURL(
      new RegExp(
        `${vmsConfig.organizationSlug}\\.${vmsConfig.baseDomain}(?::\\d+)?`,
      ),
    );
    await auth.logout();
  });

  test("invalid credentials stay on login and expose the API error", async ({
    page,
  }) => {
    await installCanonicalApi(page, {
      loginErrorMessage: "Email or password is incorrect.",
    });
    const auth = new AuthPage(page);
    await auth.openLogin();
    await auth.login("wrong@example.com", "wrong-password", false);
    await expect(page).toHaveURL(/\/auth\/login\/?(?:\?.*)?$/);
    await expect(
      page.getByRole("main").getByText(/email or password is incorrect/i),
    ).toBeVisible();
  });

  test("authenticated tenant deep link preserves the requested route", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/admin/places?site_id=site-harbour`);
    await expect(page).toHaveURL(
      /\/admin\/places\/?\?site_id=site-harbour$/,
    );
    await expect(
      page.getByRole("heading", { name: "Places" }),
    ).toBeVisible();
  });
});
