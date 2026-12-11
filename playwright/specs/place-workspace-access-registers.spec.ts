import { expect, test } from "../fixtures/test";
import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

const placeId = "place-access-register-e2e";
const now = Date.now();
const invitations = [
  {
    id: "invitation-upcoming-e2e",
    host_party_id: "party-access-register-e2e",
    destination_place_id: placeId,
    code: "VISIT-CURRENT-E2E",
    qr_code_url: null,
    status: "ready",
    valid_from: new Date(now + 3_600_000).toISOString(),
    valid_to: new Date(now + 7_200_000).toISOString(),
    max_uses: 1,
    uses_count: 0,
    purpose: "Delivery",
    additional_information: null,
    requested_at: new Date(now).toISOString(),
    decided_at: null,
    host_party: { display_name: "Alex Morgan" },
    destination_place: {
      id: placeId,
      name: "Apartment A1",
      kind: "unit",
      address: "14 Marina Road, Lagos",
    },
    guests: [
      {
        id: "visitor-current-e2e",
        display_name_snapshot: "Sam Expected",
        email_snapshot: "sam@example.test",
        phone_snapshot: null,
        suffix: "001",
        state: "not_checked_in",
        has_checked_in: false,
      },
    ],
  },
  {
    id: "invitation-history-e2e",
    host_party_id: "party-access-register-e2e",
    destination_place_id: placeId,
    code: "VISIT-CLOSED-E2E",
    qr_code_url: null,
    status: "cancelled",
    valid_from: new Date(now - 86_400_000).toISOString(),
    valid_to: new Date(now - 43_200_000).toISOString(),
    max_uses: 1,
    uses_count: 0,
    purpose: "Parcel pickup",
    additional_information: null,
    requested_at: new Date(now - 86_400_000).toISOString(),
    decided_at: null,
    host_party: { display_name: "Alex Morgan" },
    destination_place: {
      id: placeId,
      name: "Apartment A1",
      kind: "unit",
      address: "14 Marina Road, Lagos",
    },
    guests: [
      {
        id: "visitor-history-e2e",
        display_name_snapshot: "Pat History",
        email_snapshot: "pat@example.test",
        phone_snapshot: null,
        suffix: "001",
        state: "not_checked_in",
        has_checked_in: false,
      },
    ],
  },
];

const workspaceContext = {
  place: {
    id: placeId,
    name: "Apartment A1",
    slug: "apartment-a1",
    kind: "unit",
    is_active: true,
    site_id: "site-access-register-e2e",
    site_name: "Cedar Block",
    address: "14 Marina Road, Lagos",
    effective_use_case: "residential",
  },
  party: {
    id: "party-access-register-e2e",
    display_name: "Alex Morgan",
    email: "alex@example.test",
    is_active: true,
  },
  relationships: [
    {
      id: "relationship-access-register-e2e",
      role: "resident",
      status: "active",
      place: { id: placeId },
      party: { id: "party-access-register-e2e" },
    },
  ],
  is_place_admin: false,
  guest_access_expired: false,
  effective_use_case: "residential",
  modules: ["access_control"],
  maintenance_categories: [],
  site_id: "site-access-register-e2e",
  site_timezone: "Africa/Lagos",
};

test("@canonical @workspace all invitation and visitor filters include closed records and address visibility persists", async ({
  context,
  page,
  scenario,
}) => {
  await installCanonicalApi(page, { role: "occupant" });
  const tenant = await seedSession(context);

  await page.route(
    `${vmsConfig.apiOrigin}/workspace/places/${placeId}/**`,
    async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (!path.endsWith("/context")) return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: workspaceContext }),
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
            items: invitations,
            total: invitations.length,
            page: 1,
            page_size: 100,
            total_pages: 1,
          },
        }),
      });
    },
  );

  await page.goto(`${tenant}/workspace/${placeId}/invitations`);
  await expect(
    page.getByRole("heading", { name: "Invitations" }),
  ).toBeVisible();
  await expect(page.getByText("Sam Expected").first()).toBeVisible();
  await expect(page.getByText("Pat History")).toHaveCount(0);
  await page.getByRole("tab", { name: "All (2)" }).click();
  await expect(page.getByText("Pat History").first()).toBeVisible();
  await scenario.step(
    "All invitations include upcoming and closed records",
    async () => {
      await expect(page.getByRole("tab", { name: "All (2)" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(page.getByText("VISIT-CLOSED-E2E").first()).toBeVisible();
    },
  );

  await page.goto(`${tenant}/workspace/${placeId}/visitors`);
  await expect(
    page.getByRole("tablist", { name: "Visitor status" }),
  ).toBeVisible();
  await expect(page.getByText("Sam Expected").first()).toBeVisible();
  await page.getByRole("tab", { name: "All (2)" }).click();
  await expect(page.getByText("Pat History").first()).toBeVisible();
  await scenario.step("All visitors include history", async () => {
    await expect(page.getByRole("tab", { name: "All (2)" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  await page.goto(`${tenant}/workspace/${placeId}`);
  await expect(page.getByText("14 Marina Road, Lagos")).toBeVisible();
  await page.getByRole("button", { name: "Hide place address" }).click();
  await expect(page.getByText("Address hidden")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Address hidden")).toBeVisible();
  await scenario.step(
    "Place address hidden preference survives reload",
    async () => {
      await expect(
        page.getByRole("button", { name: "Show place address" }),
      ).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "Show place address" }).click();
      await expect(page.getByText("14 Marina Road, Lagos")).toBeVisible();
    },
  );
});
