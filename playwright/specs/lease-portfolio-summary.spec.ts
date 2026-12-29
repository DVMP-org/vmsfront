import { expect, test } from "../fixtures/test";

import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

const chargeLine = {
  id: "line-rent",
  name: "Rent",
  amount: "1200000.00",
  currency: "NGN",
  recurrence: "monthly",
  first_due_date: "2026-12-15T09:00:00Z",
  installment_count: 12,
  installment_amount: "100000.00",
  last_installment_amount: "100000.00",
  create_definition: true,
  charge_definition_id: null,
  charge_assignment_id: null,
  status: "planned",
  created_at: "2026-12-01T09:00:00Z",
};

function lease(id: string, status: string, endsAt: string) {
  return {
    id,
    organization_id: "org-harbour",
    site_id: "site-harbour",
    place_id: "place-harbour",
    party_id: `party-${id}`,
    reference: id.toUpperCase(),
    kind: "lease",
    status,
    starts_at: "2026-01-01T00:00:00Z",
    ends_at: endsAt,
    rent_amount: "1200000.00",
    currency: "NGN",
    rent_cadence: "monthly",
    deposit_amount: null,
    deposit_held: "0.00",
    notice_days: 30,
    notes: null,
    signed_at: null,
    accepted_at: null,
    accepted_by_party_id: null,
    terminated_on: null,
    termination_reason: null,
    renewed_from_id: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    place_name: "Harbour Court — Unit 1",
    party_name: `Party ${id}`,
    charge_lines: [chargeLine],
    documents: [],
    document_folders: [],
  };
}

test.describe("@canonical Site lease portfolio summary", () => {
  test("shows accessible proportions grounded in the current lease list", async ({
    context,
    page,
  }, testInfo) => {
    await installCanonicalApi(page, {
      leases: [
        lease("active-1", "active", "2027-06-30T23:59:00Z"),
        lease("expiring-1", "expiring", "2026-12-27T23:59:00Z"),
        lease("draft-1", "pending_signature", "2027-12-31T23:59:00Z"),
        lease("ended-1", "terminated", "2026-05-31T23:59:00Z"),
      ],
    });
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/admin/leases?site_id=site-harbour`);

    await expect(
      page.getByRole("heading", { name: "Agreements and what they bill" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Lease portfolio summary" }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: "2 of 4 agreements are active or expiring",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: "1 of 4 agreements are drafts or awaiting signature",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: "1 of 2 live leases need expiry attention",
      }),
    ).toBeVisible();

    if (testInfo.project.name === "mobile-chromium") {
      await page.getByRole("button", { name: /Open filters/ }).click();
      const filterDrawer = page.getByRole("dialog", {
        name: "Site leases filters",
      });
      await expect(filterDrawer.getByLabel("Filter by Status")).toBeVisible();
      await expect(
        filterDrawer.getByLabel("Filter by Agreement type"),
      ).toBeVisible();
      await expect(filterDrawer.getByLabel("Filter by Currency")).toBeVisible();
      await expect(
        filterDrawer.getByLabel("Filter by Lease end date range"),
      ).toBeVisible();
      await filterDrawer.getByRole("button", { name: "Show results" }).click();
    } else {
      await expect(
        page.getByRole("combobox", { name: "Filter by Agreement type" }),
      ).toBeVisible();
      await expect(
        page.getByText("More filters", { exact: true }),
      ).toBeVisible();
      await page.getByText("More filters", { exact: true }).click();
      await expect(
        page.getByRole("combobox", { name: "Filter by Currency" }),
      ).toBeVisible();
      await expect(
        page.getByLabel("Filter by Lease end date range"),
      ).toBeVisible();
    }

    const leases =
      testInfo.project.name === "mobile-chromium"
        ? page.getByRole("list", { name: "Site leases row summaries" })
        : page.getByRole("table", { name: "Site leases" });
    await expect(
      leases.getByText("Party active-1", { exact: true }),
    ).toBeVisible();

    if (testInfo.project.name === "mobile-chromium") {
      await page.getByRole("button", { name: /Open filters/ }).click();
    }
    const agreementType = page.getByRole("combobox", {
      name: "Filter by Agreement type",
    });
    await agreementType.selectOption("licence");
    await expect(page).toHaveURL(/list\.site-leases\.filter\.kind=licence/);
    if (testInfo.project.name === "mobile-chromium") {
      await page
        .getByRole("dialog", { name: "Site leases filters" })
        .getByRole("button", { name: "Show results" })
        .click();
    }
    await page.reload();
    if (testInfo.project.name === "mobile-chromium") {
      await page.getByRole("button", { name: /Open filters/ }).click();
    }
    await expect(
      page.getByRole("combobox", { name: "Filter by Agreement type" }),
    ).toHaveValue("licence");
    await expect(
      page
        .getByText("Nothing matches the current search and filters.")
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    await expect(
      page.getByRole("img", {
        name: "2 of 4 agreements are active or expiring",
      }),
    ).toBeVisible();
  });
});
