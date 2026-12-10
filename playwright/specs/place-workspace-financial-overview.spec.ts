import { expect, test } from "../fixtures/test";
import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

const placeId = "place-card-e2e";
const charges = [
  {
    id: "schedule-next",
    title: "Monthly rent",
    due_date: "2026-12-12T00:00:00Z",
    amount: "950000.00",
    balance: "950000.00",
    currency: "NGN",
    status: "scheduled",
    can_pay: true,
    recurrence: "monthly",
    is_recurring: true,
  },
  {
    id: "schedule-overdue",
    title: "Water service",
    due_date: "2026-12-05T00:00:00Z",
    amount: "18000.00",
    balance: "18000.00",
    currency: "NGN",
    status: "overdue",
    can_pay: false,
    recurrence: "quarterly",
    is_recurring: true,
  },
  {
    id: "schedule-upcoming",
    title: "Estate services",
    due_date: "2027-01-05T00:00:00Z",
    amount: "42000.00",
    balance: "42000.00",
    currency: "NGN",
    status: "scheduled",
    can_pay: false,
    recurrence: "monthly",
    is_recurring: true,
  },
  {
    id: "schedule-later",
    title: "Security levy",
    due_date: "2027-02-01T00:00:00Z",
    amount: "25000.00",
    balance: "25000.00",
    currency: "NGN",
    status: "scheduled",
    can_pay: false,
    recurrence: "yearly",
    is_recurring: true,
  },
];
const placeContext = {
  place: {
    id: placeId,
    name: "Flat A1",
    slug: "flat-a1",
    kind: "unit",
    is_active: true,
    site_id: "site-harbour",
    site_name: "Cedar Block",
    effective_use_case: "residential",
    address: "Harbour Court · Cedar Block",
  },
  party: {
    id: "party-resident-e2e",
    display_name: "Maya Okafor",
    email: "maya@example.test",
    is_active: true,
  },
  relationships: [
    {
      id: "relationship-resident-e2e",
      role: "resident",
      status: "active",
      place: { id: placeId },
      party: { id: "party-resident-e2e" },
    },
  ],
  is_place_admin: false,
  guest_access_expired: false,
  effective_use_case: "residential",
  modules: ["billing"],
  maintenance_categories: [],
  site_id: "site-harbour",
  site_timezone: "Africa/Lagos",
};

async function installPlaceWorkspaceRoutes(
  page: import("@playwright/test").Page,
  responses: Record<string, unknown>,
) {
  await page.route(
    `${vmsConfig.apiOrigin}/workspace/places/${placeId}/**`,
    async (route) => {
      const path = new URL(route.request().url()).pathname;
      const key = path.endsWith("/context")
        ? "context"
        : path.endsWith("/charges/definitions")
          ? "chargeDefinitions"
          : path.endsWith("/charges")
            ? "charges"
            : path.endsWith("/wallet/activity")
              ? "walletActivity"
              : path.endsWith("/wallet/funding-intents")
                ? "fundingIntents"
                : path.endsWith("/wallet")
                  ? "wallet"
                  : null;
      const data = key === "context" ? placeContext : key ? responses[key] : undefined;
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
}

test.describe("@canonical @workspace resident financial overview", () => {
  test("separates the next payment from other open installments", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "occupant" });
    const tenant = await seedSession(context);

    await page.route(
      `${vmsConfig.apiOrigin}/workspace/places/${placeId}/**`,
      async (route) => {
        const path = new URL(route.request().url()).pathname;
        const data = path.endsWith("/context")
          ? placeContext
          : path.endsWith("/charges")
            ? { items: charges, total: charges.length, page: 1, page_size: 20 }
            : null;

        if (data === null) {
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

    await page.goto(`${tenant}/workspace/${placeId}`);

    await expect(
      page.getByRole("heading", { name: "Home overview" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Other open charges" }),
    ).toBeVisible();
    await expect(page.getByText("3 additional installments")).toBeVisible();
    await expect(page.getByRole("link", { name: "Monthly rent" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Water service" })).toBeVisible();
    await expect(page.getByText("Overdue", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "View all charges" })).toBeVisible();
  });

  test("shows the Party charge register chart from charge definition totals", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "occupant" });
    const tenant = await seedSession(context);
    await installPlaceWorkspaceRoutes(page, {
      chargeDefinitions: {
        items: [
          {
            definition_id: "rent-definition",
            title: "Monthly rent",
            recurrence: "monthly",
            is_recurring: true,
            is_flexible: false,
            amount: "950000.00",
            currency: "NGN",
            schedule_count: 4,
            open_count: 2,
            outstanding: "950000.00",
            paid: "2850000.00",
            next_due_date: "2026-12-12T00:00:00Z",
            can_pay: true,
            status: "outstanding",
          },
        ],
        total: 1,
      },
    });

    await page.goto(`${tenant}/workspace/${placeId}/charges`);

    await expect(
      page.getByRole("heading", { name: "Charge balances · NGN" }),
    ).toBeVisible();
    await expect(page.getByRole("img", { name: /Outstanding: NGN/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /Paid: NGN/ })).toBeVisible();
  });

  test("shows posted Party wallet activity as daily credit and debit trends", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "occupant" });
    const tenant = await seedSession(context);
    await installPlaceWorkspaceRoutes(page, {
      wallet: {
        wallet_id: "wallet-resident",
        organization_id: "org-harbour",
        party_id: "party-resident-e2e",
        currency: "NGN",
        status: "active",
        posted_minor: 380000,
        held_minor: 0,
        available_minor: 380000,
        posted: "3800.00",
        held: "0.00",
        available: "3800.00",
        as_of: "2026-12-08T11:00:00Z",
      },
      fundingIntents: { items: [], total: 0 },
      walletActivity: {
        items: [
          {
            id: "wallet-credit",
            reference: "WAL-101",
            kind: "funding",
            amount: "5000.00",
            amount_minor: 500000,
            currency: "NGN",
            direction: "credit",
            created_at: "2026-12-08T10:00:00Z",
          },
          {
            id: "wallet-debit",
            reference: "WAL-102",
            kind: "settlement",
            amount: "1200.00",
            amount_minor: 120000,
            currency: "NGN",
            direction: "debit",
            created_at: "2026-12-08T11:00:00Z",
          },
        ],
        total: 2,
        page: 1,
        page_size: 20,
      },
    });

    await page.goto(`${tenant}/workspace/${placeId}/wallet`);

    await expect(
      page.getByRole("heading", { name: "Wallet activity by day" }),
    ).toBeVisible();
    await expect(page.getByRole("img", { name: /Credits: NGN/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /Debits: NGN/ })).toBeVisible();
  });
});
