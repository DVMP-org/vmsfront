import { expect, test } from "../../fixtures/test";
import type { APIRequestContext } from "@playwright/test";
import {
  authHeaders,
  captureApiState,
  expectApiData,
  makeIdentity,
  makeOrganizationIdentity,
} from "./helpers";

async function createSiteAdminWorkspace(request: APIRequestContext) {
  const adminIdentity = makeIdentity();
  const registration = await request.post("/auth/register", {
    data: {
      email: adminIdentity.email,
      first_name: adminIdentity.firstName,
      last_name: adminIdentity.lastName,
      password: adminIdentity.password,
    },
  });
  const adminAuth = await expectApiData<{
    user: { id: string; email: string; first_name: string; last_name: string };
    token: string;
  }>(registration, 200);
  const admin = { ...adminAuth.user, token: adminAuth.token };

  const organizationIdentity = makeOrganizationIdentity();
  const organizationResponse = await request.post("/organizations/create", {
    headers: authHeaders(admin),
    data: organizationIdentity,
  });
  const organization = await expectApiData<{
    id: string;
    slug: string;
    name: string;
  }>(organizationResponse, 200);
  const siteResponse = await request.post(
    "/organizations/" + organization.slug + "/sites",
    {
      headers: authHeaders(admin, organization.slug),
      data: {
        name: "Wallet Trend Site " + organization.slug.slice(-6),
        use_case: "residential",
        admin_user_id: admin.id,
        description: "Synthetic wallet trend API E2E workspace",
        address: "19 Marina Road, Lagos",
        timezone: "Africa/Lagos",
      },
    },
  );
  const site = await expectApiData<{ id: string }>(siteResponse, 201);
  const headers = {
    ...authHeaders(admin, organization.slug),
    "X-Site": site.id,
  };
  const placeResponse = await request.post("/admin/places", {
    headers,
    data: {
      name: "Wallet Trend Unit " + organization.slug.slice(-6),
      kind: "unit",
      site_id: site.id,
    },
  });
  const place = await expectApiData<{ id: string }>(placeResponse, 201);

  const residentIdentity = makeIdentity();
  const residentRegistration = await request.post("/auth/register", {
    data: {
      email: residentIdentity.email,
      first_name: residentIdentity.firstName,
      last_name: residentIdentity.lastName,
      password: residentIdentity.password,
    },
  });
  const residentAuth = await expectApiData<{
    user: { id: string; email: string; first_name: string; last_name: string };
    token: string;
  }>(residentRegistration, 200);
  const partyResponse = await request.post("/admin/parties", {
    headers,
    data: {
      display_name:
        residentIdentity.firstName + " " + residentIdentity.lastName,
      email: residentIdentity.email,
      user_id: residentAuth.user.id,
    },
  });
  const party = await expectApiData<{ id: string; user_id: string }>(
    partyResponse,
    201,
  );
  expect(party.user_id).toBe(residentAuth.user.id);
  const relationshipResponse = await request.post(
    "/admin/place-relationships",
    {
      headers,
      data: {
        party_id: party.id,
        place_id: place.id,
        role: "resident",
        status: "active",
      },
    },
  );
  const relationship = await expectApiData<{
    status: string;
    party: { id: string };
    place: { id: string };
  }>(relationshipResponse, 201);
  expect(relationship.status).toBe("active");
  expect(relationship.party.id).toBe(party.id);
  expect(relationship.place.id).toBe(place.id);

  return {
    admin,
    organization,
    place,
    resident: { ...residentAuth.user, token: residentAuth.token },
  };
}

test("@api-live @wallet wallet trend returns a timezone-aware daily series", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Wallet trend API workflow",
    "Creating this scenario's own users, organization, Site, Place, Party and relationship.",
  );
  const { organization, place, resident } =
    await createSiteAdminWorkspace(request);
  const headers = authHeaders(resident, organization.slug);

  const response = await request.get(
    "/workspace/places/" + place.id + "/wallet/activity/trend",
    {
      headers,
      params: { days: 7, timezone: "Africa/Lagos" },
    },
  );
  const trend = await expectApiData<{
    currency: string;
    timezone: string;
    days: Array<{
      date: string;
      opening_minor: number;
      closing_minor: number;
      credits_minor: number;
      debits_minor: number;
      categories: Array<{ kind: string; transaction_count: number }>;
    }>;
  }>(response, 200);

  expect(trend.currency).toBe("NGN");
  expect(trend.timezone).toBe("Africa/Lagos");
  expect(trend.days).toHaveLength(7);
  expect(
    trend.days.every(
      (day, index) =>
        index === 0 ||
        Date.parse(day.date + "T00:00:00Z") -
          Date.parse(trend.days[index - 1].date + "T00:00:00Z") ===
          24 * 60 * 60 * 1000,
    ),
  ).toBe(true);
  expect(
    trend.days.every(
      (day) =>
        day.closing_minor === day.opening_minor &&
        day.credits_minor === 0 &&
        day.debits_minor === 0 &&
        day.categories.length === 0,
    ),
  ).toBe(true);

  const dateFilter = await request.get(
    "/workspace/places/" + place.id + "/wallet/activity",
    {
      headers,
      params: {
        page: 1,
        page_size: 20,
        created_on: trend.days[6].date,
        timezone: trend.timezone,
      },
    },
  );
  const activity = await expectApiData<{ total: number; items: unknown[] }>(
    dateFilter,
    200,
  );
  expect(activity.total).toBe(0);
  expect(activity.items).toHaveLength(0);

  await scenario.step(
    "Verify daily trend and selected-date journal query",
    async () => {
      await captureApiState(
        page,
        "Wallet trend series returned",
        "GET /workspace/places/" +
          place.id +
          "/wallet/activity/trend?days=7&timezone=Africa%2FLagos → 200\nSeven continuous local dates returned with posted balances and category totals.\nGET /workspace/places/" +
          place.id +
          "/wallet/activity?created_on=" +
          trend.days[6].date +
          " → 200\nNo journals were posted for this newly created wallet.",
      );
    },
  );
});
