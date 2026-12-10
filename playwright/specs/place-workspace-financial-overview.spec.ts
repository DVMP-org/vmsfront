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
let walletOpening = 1800000;
const walletTrendDays = Array.from({ length: 30 }, (_, index) => {
  const day = new Date(Date.UTC(2026, 10, 11 + index))
    .toISOString()
    .slice(0, 10);
  const kind = index % 5 === 4 ? "funding" : index % 7 === 6 ? "refund" : index % 11 === 10 ? "adjustment" : "settlement";
  const credits = kind === "funding" ? 250000 : kind === "refund" ? 12000 : 0;
  const debits = kind === "settlement" ? 35000 : kind === "adjustment" ? 5000 : 0;
  const opening = walletOpening;
  walletOpening += credits - debits;
  return {
    date: day,
    opening_minor: opening,
    closing_minor: walletOpening,
    credits_minor: credits,
    debits_minor: debits,
    categories: [{ kind, credits_minor: credits, debits_minor: debits, transaction_count: 1 }],
  };
});
const walletJournalEntries = walletTrendDays.map((day, index) => {
  const category = day.categories[0];
  const credit = category.credits_minor > 0;
  const amountMinor = credit ? category.credits_minor : category.debits_minor;
  return {
    id: `wallet-${index + 101}`,
    reference: `WAL-${index + 101}`,
    kind: category.kind,
    description: { funding: "Wallet top-up", settlement: "Service charge payment", refund: "Charge refund", adjustment: "Wallet balance adjustment" }[category.kind],
    amount: (amountMinor / 100).toFixed(2),
    amount_minor: amountMinor,
    currency: "NGN",
    direction: credit ? "credit" : "debit",
    created_at: `${day.date}T10:00:00Z`,
  };
}).reverse();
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
            : path.endsWith("/wallet/activity/trend")
              ? "walletActivityTrend"
              : path.endsWith("/wallet/activity")
                ? "walletActivity"
                : path.endsWith("/wallet/funding-intents")
                  ? "fundingIntents"
                  : path.endsWith("/wallet")
                    ? "wallet"
                    : null;
      let data =
        key === "context" ? placeContext : key ? responses[key] : undefined;
      if (key === "walletActivity" && data) {
        const params = new URL(route.request().url()).searchParams;
        const activity = data as { items: Array<{ created_at: string; kind: string }>; total: number; page: number; page_size: number };
        const requestedDate = params.get("created_on");
        const requestedKind = params.get("kind");
        const page = Number(params.get("page") || 1);
        const pageSize = Number(params.get("page_size") || 6);
        const filtered = activity.items.filter((item) => (!requestedDate || item.created_at.slice(0, 10) === requestedDate) && (!requestedKind || item.kind === requestedKind));
        data = { ...activity, items: filtered.slice((page - 1) * pageSize, page * pageSize), total: filtered.length, page, page_size: pageSize };
      }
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
    await expect(
      page.getByRole("link", { name: "Monthly rent" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Water service" }),
    ).toBeVisible();
    await expect(page.getByText("Overdue", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "View all charges" }),
    ).toBeVisible();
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
    await expect(
      page.getByRole("img", { name: /Outstanding: NGN/ }),
    ).toBeVisible();
    await expect(page.getByRole("img", { name: /Paid: NGN/ })).toBeVisible();
  });

  test("shows wallet balance chart and transaction table", async ({
    context,
    page,
    isMobile,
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
        posted_minor: walletOpening,
        held_minor: 0,
        available_minor: walletOpening,
        posted: (walletOpening / 100).toFixed(2),
        held: "0.00",
        available: (walletOpening / 100).toFixed(2),
        as_of: "2026-12-08T11:00:00Z",
      },
      fundingIntents: { items: [], total: 0 },
      walletActivityTrend: {
        currency: "NGN",
        timezone: "Africa/Lagos",
        days: walletTrendDays,
      },
      walletActivity: {
        items: walletJournalEntries,
        total: walletJournalEntries.length,
        page: 1,
        page_size: 6,
      },
    });

    await page.goto(`${tenant}/workspace/${placeId}/wallet`);

    const balanceCard = page.locator(
      "section[aria-labelledby='wallet-balance-heading']",
    );
    await expect(
      balanceCard.getByRole("heading", { name: "Wallet Activity" }),
    ).toBeVisible();
    await expect(
      balanceCard.getByRole("group", {
        name: "Wallet balance, posted closing balance by day",
      }),
    ).toBeVisible();
    await expect(balanceCard.getByRole("button", { name: "Top Up Wallet" })).toBeVisible();
    await expect(balanceCard.getByRole("link", { name: "Make Payment" })).toBeVisible();
    const transactions = page.locator("section[aria-labelledby='wallet-transactions-heading']");
    if (!isMobile) await expect(transactions.getByRole("columnheader", { name: "Date & Time" })).toBeVisible();
    await expect(transactions.getByRole("button", { name: "WAL-130" })).toBeVisible();
    await expect(transactions.getByText("Showing 6 of 30 transactions")).toBeVisible();
    await transactions.getByRole("button", { name: "Page 2" }).click();
    await expect(transactions.getByRole("button", { name: "WAL-124" })).toBeVisible();
    await transactions.getByRole("button", { name: "Page 1" }).click();
    await transactions.getByRole("combobox", { name: "Filter transaction category" }).selectOption("funding");
    await expect(transactions.getByText("Showing 6 of 6 transactions")).toBeVisible();
    await transactions.getByRole("combobox", { name: "Filter transaction category" }).selectOption("all");
    await balanceCard.getByRole("button", { name: /Dec 8, 2026, closing balance/ }).click();
    await expect(
      page.getByText("Posted journals for 2026-12-08"),
    ).toBeVisible();
    await expect(transactions.getByRole("button", { name: "WAL-128" })).toBeVisible();
    await expect(transactions.getByRole("button", { name: "WAL-129" })).toHaveCount(0);
    await page.getByRole("button", { name: "Clear date" }).click();
    await transactions.getByRole("button", { name: "WAL-129" }).click();
    await expect(page.getByText("WAL-129", { exact: true }).last()).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
  });
});
