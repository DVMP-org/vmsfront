import { expect, test } from "../fixtures/test";

import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { AuthPage } from "../pages/AuthPage";
import { OrganizationSetupPage } from "../pages/OrganizationSetupPage";

test.describe("@canonical @onboarding authoritative first-run flow", () => {
  test("registration → organization creation → first Site setup", async ({
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, { emptyOrganizationIndex: true });
    const organizationSlug = `${vmsConfig.organizationSlug}-registration`;
    const setup = new OrganizationSetupPage(page);

    await page.goto(`${vmsConfig.webBaseURL}/auth/register`);
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("heading", { name: "Create your account." }),
    ).toBeVisible();

    await scenario.step("Verify registration page and validation", async () => {
      await expect(
        page.getByRole("heading", { name: "Create your account." }),
      ).toBeVisible();
      await scenario.capture("registration-form-loaded");
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(page.getByText("Email is required")).toBeVisible();
      await expect(page.getByText("First name is required")).toBeVisible();
      await scenario.capture("registration-validation-errors");
    });

    await scenario.step("Register the E2E account", async () => {
      await page.getByLabel("First name").fill(vmsConfig.adminFirstName);
      await page.getByLabel("Last name").fill(vmsConfig.adminLastName);
      await page.getByLabel("Work email").fill(vmsConfig.adminEmail);
      await page
        .getByRole("textbox", { name: "Password", exact: true })
        .fill(vmsConfig.adminPassword);
      await page
        .getByRole("textbox", { name: "Confirm password" })
        .fill(vmsConfig.adminPassword);
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(page).toHaveURL(/\/organizations\/?$/);
      await expect(
        page.getByRole("button", { name: /create.*organization/i }),
      ).toBeVisible();
    });

    await scenario.step("Create the first organization", async () => {
      await setup.createOrganization({
        name: vmsConfig.organizationName,
        slug: organizationSlug,
      });
      await expect(page).toHaveURL(
        new RegExp(
          `${organizationSlug}\\.${vmsConfig.baseDomain}(?::\\d+)?/plans`,
        ),
      );
    });

    await scenario.step(
      "Activate a plan and create the first Site",
      async () => {
        await setup.activateFreePlan();
        await setup.createFirstSite({
          name: vmsConfig.siteName,
          address: "19 Marina Road, Lagos",
          description: "Synthetic E2E organization Site",
        });
        await expect(
          page.getByRole("heading", { name: "Workspaces", exact: true }),
        ).toBeVisible();
      },
    );
  });

  test("login → organizations → create organization → plan → first Site → Workspaces", async ({
    page,
    scenario,
  }) => {
    await installCanonicalApi(page, { emptyOrganizationIndex: true });
    const auth = new AuthPage(page);
    const setup = new OrganizationSetupPage(page);
    const slug = vmsConfig.organizationSlug;

    await scenario.step("Authenticate on the base domain", async () => {
      await auth.openLogin();
      await auth.login();
      await expect(page).toHaveURL(/\/organizations\/?$/);
    });

    await scenario.step("Create the organization", async () => {
      await setup.createOrganization({
        name: vmsConfig.organizationName,
        slug,
      });
      await expect(page).toHaveURL(
        new RegExp(`${slug}\\.${vmsConfig.baseDomain}(?::\\d+)?/plans`),
      );
    });

    await scenario.step("Activate the plan", async () => {
      await setup.activateFreePlan();
      await expect(page).toHaveURL(
        new RegExp(
          `${slug}\\.${vmsConfig.baseDomain}(?::\\d+)?/setup/first-site`,
        ),
      );
      await setup.expectStandaloneSetupShell();
    });

    await scenario.step("Create the first Site", async () => {
      await setup.createFirstSite({
        name: vmsConfig.siteName,
        address: "19 Marina Road, Lagos",
        description: "Mixed-use waterfront operations",
      });
      await expect(
        page.getByRole("heading", { name: "Workspaces", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", {
          name: `Open ${vmsConfig.siteName} workspace`,
        }),
      ).toBeVisible();
    });
  });

  test("standalone setup survives reload and keeps the admin shell absent", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { needsFirstSite: true });
    const tenant = await seedSession(context, { needsFirstSite: true });
    const setup = new OrganizationSetupPage(page);

    await page.goto(`${tenant}/setup/first-site`);
    await setup.expectStandaloneSetupShell();
    await page.reload();
    await setup.expectStandaloneSetupShell();
    await expect(
      page.getByRole("link", { name: "Back to plan" }),
    ).toHaveAttribute("href", "/plans/?setup=first-site");
  });

  test("retired first-place setup URLs are not redirected into onboarding", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { needsFirstSite: true });
    const tenant = await seedSession(context, { needsFirstSite: true });

    await page.goto(`${tenant}/setup/first-place`);

    await expect(page).not.toHaveURL(/\/setup\/first-site\/?$/);
    await expect(
      page.getByRole("heading", { name: "Create your first Site" }),
    ).toHaveCount(0);
  });

  test("admin entry without a Site redirects to standalone setup", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { needsFirstSite: true });
    const tenant = await seedSession(context, { needsFirstSite: true });

    await page.goto(`${tenant}/admin`);

    await expect(page).toHaveURL(/\/setup\/first-site\/?$/);
    await expect(
      page.getByRole("heading", { name: "Create your first Site" }),
    ).toBeVisible();
  });

  test("organization-only member with a place cannot enter management", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "member" });
    const tenant = await seedSession(context);

    await page.goto(`${tenant}/admin`);

    // Membership alone never grants the management workspace: the member is
    // sent to the organization index, which explains the restriction.
    await expect(page).toHaveURL(
      /\/organization\/?\?reason=management-required/,
    );
    await expect(
      page.getByRole("heading", {
        name: "Organization management is restricted",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Administration" }),
    ).toHaveCount(0);
  });

  test("completed setup directs the user back to Workspaces", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { needsFirstSite: false });
    const tenant = await seedSession(context);

    await page.goto(`${tenant}/setup/first-site`);

    // A finished organization sends the operator straight to the lobby.
    await expect(page).toHaveURL(/\/\?lobby=1$/);
    await expect(
      page.getByRole("heading", { name: "Workspaces", exact: true }),
    ).toBeVisible();
  });

  test("employee onboarding link opens the tenant invitation page", async ({
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page, {
      invitedEmployee: true,
      useCase: "residential",
    });
    const tenant = vmsConfig.tenantURL(vmsConfig.organizationSlug);

    await page.goto(
      `${vmsConfig.apiOrigin}/auth/onboarding?token=e2e-onboarding-token`,
    );
    await expect(page).toHaveURL(
      new RegExp(
        `^${tenant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/auth/onboarding/?(?:\\?token=e2e-onboarding-token)?$`,
      ),
    );
    await expect(
      page.getByRole("heading", { name: "Your Profile" }),
    ).toBeVisible();
    await expect(page.getByLabel("Email Address")).toHaveValue(
      "adaeze.okafor@example.test",
    );
    await expect(page).not.toHaveURL(
      new RegExp(
        `^${vmsConfig.webBaseURL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/auth/onboarding`,
      ),
    );

    await scenario.step("review the tenant invitation page", async () => {
      await expect(
        page.getByRole("heading", { name: "Your Profile" }),
      ).toBeVisible();
      await expect(page.getByLabel("Email Address")).toHaveValue(
        "adaeze.okafor@example.test",
      );
    });

    await scenario.step("complete the invited employee profile", async () => {
      await page.getByLabel("First Name").fill("Adaeze");
      await page.getByLabel("Last Name").fill("Okafor");
      await page.getByLabel("Phone Number").fill("+2348010000101");
      await page.getByRole("button", { name: "Continue to Security" }).click();
      await page.getByLabel("Create Password").fill("Welcome123!");
      await page.getByLabel("Confirm Password").fill("Welcome123!");
      await page.getByRole("button", { name: "Complete Activation" }).click();
    });

    await expect(page).toHaveURL(/\/staff\/site-harbour\/?/);
    await expect(
      page.getByRole("heading", { name: "Harbour Court" }),
    ).toBeVisible();
    expect(api.mutations).toContain("auth.onboard");
  });
});
