import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";
import { vmsConfig } from "../configs/vms.config";

const contractor = {
  id: "contractor-e2e-1",
  organization_id: "org-e2e-1",
  site_id: "site-e2e-1",
  contact_name: "Sam Contractor",
  company_name: "Example Services",
  email: "sam@example.test",
  phone: null,
  purpose: "Electrical repairs",
  status: "active",
  requires_permit: false,
  permit_reference: null,
  permit_expires_at: null,
  access_from: "2026-12-11T12:00:00Z",
  access_to: "2026-12-12T12:00:00Z",
  notes: "Bring a ladder",
  invited_at: null,
  revoked_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

test("contractor drawer stays populated on desktop and mobile", async ({
  context,
  page,
  scenario,
}) => {
  await installCanonicalApi(page, { role: "admin", useCase: "residential" });
  const tenant = await seedSession(context);
  await page.route(
    `${vmsConfig.apiOrigin}/admin/contractors**`,
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            items: [contractor],
            page: 1,
            page_size: 20,
            total: 1,
            total_pages: 1,
          },
        }),
      });
    },
  );

  await page.goto(`${tenant}/admin/contractors`);
  await expect(
    page.getByRole("heading", { name: "Contractors" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Manage" }).click();

  const drawer = page.getByRole("dialog", { name: "Manage Sam Contractor" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByLabel("Purpose")).toHaveValue("Electrical repairs");
  await expect(
    drawer.getByText(/Times are shown in the Site time zone/),
  ).toBeVisible();
  await scenario.step("Contractor management drawer", async () => {
    await expect(drawer.getByLabel("Purpose")).toHaveValue(
      "Electrical repairs",
    );
    await expect(drawer.getByLabel("Allowed from")).toHaveValue(
      "2026-12-11T13:00",
    );
  });
});
