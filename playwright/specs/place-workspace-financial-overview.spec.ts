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
  const kind =
    index % 5 === 4
      ? "funding"
      : index % 7 === 6
        ? "refund"
        : index % 11 === 10
          ? "adjustment"
          : "settlement";
  const credits = kind === "funding" ? 250000 : kind === "refund" ? 12000 : 0;
  const debits =
    kind === "settlement" ? 35000 : kind === "adjustment" ? 5000 : 0;
  const opening = walletOpening;
  walletOpening += credits - debits;
  return {
    date: day,
    opening_minor: opening,
    closing_minor: walletOpening,
    credits_minor: credits,
    debits_minor: debits,
    categories: [
      {
        kind,
        credits_minor: credits,
        debits_minor: debits,
        transaction_count: 1,
      },
    ],
  };
});
const walletJournalEntries = walletTrendDays
  .map((day, index) => {
    const category = day.categories[0];
    const credit = category.credits_minor > 0;
    const amountMinor = credit ? category.credits_minor : category.debits_minor;
    return {
      id: `wallet-${index + 101}`,
      reference: `WAL-${index + 101}`,
      kind: category.kind,
      description: {
        funding: "Wallet top-up",
        settlement: "Service charge payment",
        refund: "Charge refund",
        adjustment: "Wallet balance adjustment",
      }[category.kind],
      amount: (amountMinor / 100).toFixed(2),
      amount_minor: amountMinor,
      currency: "USD",
      direction: credit ? "credit" : "debit",
      created_at: `${day.date}T10:00:00Z`,
    };
  })
  .reverse();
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
        const activity = data as {
          items: Array<{ created_at: string; kind: string }>;
          total: number;
          page: number;
          page_size: number;
        };
        const requestedDate = params.get("created_on");
        const requestedKind = params.get("kind");
        const page = Number(params.get("page") || 1);
        const pageSize = Number(params.get("page_size") || 6);
        const filtered = activity.items.filter(
          (item) =>
            (!requestedDate ||
              item.created_at.slice(0, 10) === requestedDate) &&
            (!requestedKind || item.kind === requestedKind),
        );
        data = {
          ...activity,
          items: filtered.slice((page - 1) * pageSize, page * pageSize),
          total: filtered.length,
          page,
          page_size: pageSize,
        };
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
  test("filters Place announcements and opens the selected notice", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "occupant" });
    const tenant = await seedSession(context);
    await page.route(
      `${vmsConfig.apiOrigin}/workspace/places/${placeId}/context`,
      async (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: { ...placeContext, modules: ["communication"] },
          }),
        }),
    );
    await page.route(
      `${vmsConfig.apiOrigin}/workspace/places/${placeId}/announcements`,
      async (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: [
              {
                id: "notice-water",
                title: "Water supply maintenance",
                body: "Water service pauses from 10:00 to 12:00.\n\nPlease store enough water before work begins.",
                priority: "urgent",
                published_at: "2026-12-09T10:00:00Z",
                is_pinned: true,
              },
              {
                id: "notice-gym",
                title: "Updated gym hours",
                body: "The gym opens at 05:00 from Monday.",
                priority: "normal",
                published_at: "2026-12-08T10:00:00Z",
                is_pinned: false,
              },
            ],
          }),
        }),
    );

    await page.goto(`${tenant}/workspace/${placeId}/announcements`);
    await expect(
      page.getByRole("heading", { name: "Announcements" }),
    ).toBeVisible();
    await expect(
      page.getByText("Water supply maintenance").first(),
    ).toBeVisible();
    await expect(page.getByText("Updated gym hours").first()).toBeVisible();

    await page.getByRole("tab", { name: /Important/ }).click();
    await expect(
      page.getByText("Water supply maintenance").first(),
    ).toBeVisible();
    await expect(page.getByText("Updated gym hours")).toHaveCount(0);

    await page.getByRole("tab", { name: /All/ }).click();
    await page
      .getByRole("textbox", { name: "Search announcements" })
      .fill("gym");
    await expect(page.getByText("Updated gym hours").first()).toBeVisible();
    await expect(page.getByText("Water supply maintenance")).toHaveCount(0);
    await expect(
      page
        .getByRole("article")
        .getByText("The gym opens at 05:00 from Monday."),
    ).toBeVisible();
  });

  test("shows the reference-style Place home with real charge navigation", async ({
    context,
    page,
  }, testInfo) => {
    await installCanonicalApi(page, { role: "occupant" });
    const tenant = await seedSession(context);
    // This overview omits visits after their access window expires.
    const visitStartsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const visitEndsAt = new Date(visitStartsAt.getTime() + 60 * 60 * 1000);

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
      page.getByRole("heading", { name: "Flat A1 — Cedar Block" }),
    ).toBeVisible();
    await expect(page.getByText("3 other open charges")).toBeVisible();
    const nextPayment = page.getByRole("region", {
      name: "Your Place and next payment",
    });
    await expect(nextPayment.getByText("Water service")).toBeVisible();
    await expect(
      nextPayment.getByText("Overdue", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "View charge" }),
    ).toHaveAttribute("href", /charge=schedule-overdue/);
    await expect(page.getByRole("link", { name: /Pay charges/ })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Recent activity" }),
    ).toBeVisible();
    if (testInfo.project.name === "mobile-chromium") {
      await expect(
        page.getByRole("link", { name: /Charge due — Water service/ }),
      ).toHaveCSS("white-space", "normal");
      await page.getByRole("button", { name: "Toggle navigation" }).click();
    }
    const navigation =
      testInfo.project.name === "mobile-chromium"
        ? page.getByRole("dialog", { name: "Place workspace" })
        : page.getByRole("navigation", { name: "Place workspace navigation" });
    await expect(
      navigation.getByRole("link", { name: "Home overview" }),
    ).toHaveAttribute("aria-current", "page");
    if (testInfo.project.name === "mobile-chromium") {
      await page.getByRole("button", { name: "Close drawer" }).click();
    }
  });

  test("shows every available home action and the live visit, request, agreement and notice", async ({
    context,
    page,
  }) => {
    await installCanonicalApi(page, { role: "occupant" });
    const tenant = await seedSession(context);
    const visitStartsAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const visitEndsAt = new Date(visitStartsAt.getTime() + 60 * 60 * 1000);
    const fullContext = {
      ...placeContext,
      modules: [
        "billing",
        "access_control",
        "maintenance",
        "communication",
        "leases",
        "documents",
      ],
    };
    await page.route(
      `${vmsConfig.apiOrigin}/workspace/places/${placeId}/**`,
      async (route) => {
        const path = new URL(route.request().url()).pathname;
        const data = path.endsWith("/context")
          ? fullContext
          : path.endsWith("/charges")
            ? { items: charges, total: charges.length, page: 1, page_size: 20 }
            : path.endsWith("/announcements")
              ? [
                  {
                    id: "notice-home",
                    title: "Estate maintenance notice",
                    body: "Water supply update",
                    priority: "normal",
                    published_at: "2026-12-09T10:00:00Z",
                    is_pinned: false,
                  },
                ]
              : path.endsWith("/maintenance")
                ? {
                    items: [
                      {
                        id: "request-home",
                        title: "Leaking kitchen sink",
                        description: "Leak",
                        category: "plumbing",
                        priority: "normal",
                        status: "in_progress",
                        created_at: "2026-12-09T09:00:00Z",
                      },
                    ],
                    total: 1,
                    page: 1,
                    page_size: 20,
                  }
                : path.endsWith("/movements")
                  ? { items: [], has_more: false }
                  : path.endsWith("/leases")
                    ? {
                        items: [
                          {
                            id: "lease-home",
                            reference: "LEASE-1",
                            kind: "residential",
                            status: "pending_signature",
                            starts_at: "2026-12-01",
                            ends_at: "2027-11-30",
                            rent_amount: "950000.00",
                            currency: "NGN",
                            rent_cadence: "monthly",
                            deposit_amount: null,
                            notice_days: 30,
                            signed_at: null,
                            accepted_at: null,
                            charge_lines: [],
                            documents: [],
                          },
                        ],
                        total: 1,
                      }
                    : undefined;
        if (data === undefined) return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data }),
        });
      },
    );
    await page.route(
      `${vmsConfig.apiOrigin}/workspace/visit-authorizations**`,
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              items: [
                {
                  id: "visit-home",
                  status: "approved",
                  valid_from: visitStartsAt.toISOString(),
                  valid_to: visitEndsAt.toISOString(),
                  requested_at: new Date().toISOString(),
                  guests: [{ display_name_snapshot: "Engineering inspection" }],
                },
              ],
              total: 1,
              page: 1,
              page_size: 100,
            },
          }),
        });
      },
    );
    await page.goto(`${tenant}/workspace/${placeId}`);
    for (const action of [
      "Invite visitor",
      "Pay charges",
      "Request maintenance",
      "View documents",
    ]) {
      await expect(
        page
          .getByRole("navigation", { name: "Quick actions" })
          .getByRole("link", { name: new RegExp(action) }),
      ).toBeVisible();
    }
    await expect(
      page.getByRole("heading", { name: "Coming up" }),
    ).toBeVisible();
    await expect(
      page.getByText("Visit — Engineering inspection"),
    ).toBeVisible();
    await expect(
      page.getByText("Maintenance — Leaking kitchen sink"),
    ).toBeVisible();
    await expect(page.getByText("Charge — Water service")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Agreement" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Review agreement" }),
    ).toBeVisible();
    await expect(page.getByText("Estate maintenance notice")).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: /Maintenance request — Leaking kitchen sink/,
      }),
    ).toBeVisible();
  });

  test("shows the Party charge activity chart and definition balances", async ({
    context,
    page,
  }, testInfo) => {
    await installCanonicalApi(page, { role: "occupant" });
    const tenant = await seedSession(context);
    await installPlaceWorkspaceRoutes(page, {
      charges: {
        items: charges,
        total: charges.length,
        page: 1,
        page_size: 100,
      },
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

    // The chart is drawn from every schedule on the page, not one month.
    await expect(
      page.getByRole("heading", { name: "Charge activity · NGN" }),
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Charge activity · NGN" }),
    ).toBeVisible();
    // The table still carries the per-definition balance for the same Place.
    const definitions =
      testInfo.project.name === "mobile-chromium"
        ? page.getByRole("list", {
            name: /Charge definitions for .* row summaries/,
          })
        : page.getByRole("table", {
            name: /Charge definitions for /,
          });
    await expect(definitions.getByText("Monthly rent")).toBeVisible();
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
        currency: "USD",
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
        currency: "USD",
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
        name: "Wallet balance and category activity",
      }),
    ).toBeVisible();
    await expect(
      balanceCard.getByRole("button", { name: "Top Up Wallet" }),
    ).toBeVisible();
    await expect(
      balanceCard.getByRole("link", { name: "Make Payment" }),
    ).toBeVisible();
    const transactions = page.locator(
      "section[aria-labelledby='wallet-transactions-heading']",
    );
    if (!isMobile)
      await expect(
        transactions.getByRole("columnheader", { name: "Date & Time" }),
      ).toBeVisible();
    await expect(
      transactions.getByRole("button", { name: "WAL-130" }),
    ).toBeVisible();
    await expect(
      transactions.getByText("Showing 6 of 30 transactions"),
    ).toBeVisible();
    await transactions.getByRole("button", { name: "Page 2" }).click();
    await expect(
      transactions.getByRole("button", { name: "WAL-124" }),
    ).toBeVisible();
    await transactions.getByRole("button", { name: "Page 1" }).click();
    await transactions
      .getByRole("combobox", { name: "Filter transaction category" })
      .selectOption("funding");
    await expect(
      transactions.getByText("Showing 6 of 6 transactions"),
    ).toBeVisible();
    await transactions
      .getByRole("combobox", { name: "Filter transaction category" })
      .selectOption("all");
    await balanceCard
      .getByRole("button", { name: /Dec 8, 2026, closing balance/ })
      .click();
    await expect(
      page.getByText("Posted journals for 2026-12-08"),
    ).toBeVisible();
    await expect(
      transactions.getByRole("button", { name: "WAL-128" }),
    ).toBeVisible();
    await expect(
      transactions.getByRole("button", { name: "WAL-129" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Clear date" }).click();
    await transactions.getByRole("button", { name: "WAL-129" }).click();
    const receipt = page.getByRole("dialog", { name: "Wallet receipt" });
    await expect(receipt.getByText("WAL-129", { exact: true })).toBeVisible();
    await expect(receipt).toContainText("$");
    await page.getByRole("button", { name: "Close", exact: true }).click();
  });
});
