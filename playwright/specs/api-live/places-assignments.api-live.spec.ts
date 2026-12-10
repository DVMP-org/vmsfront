import { expect, test } from "../../fixtures/test";
import type { APIRequestContext } from "@playwright/test";
import {
  authHeaders,
  captureApiState,
  expectApiData,
  makeIdentity,
  makeOrganizationIdentity,
  type LiveOrganization,
  type LivePlace,
  type LiveSite,
  type LiveUser,
} from "./helpers";

async function createApiWorkspace(request: APIRequestContext) {
  const identity = makeIdentity();
  const registration = await request.post("/auth/register", {
    data: {
      email: identity.email,
      first_name: identity.firstName,
      last_name: identity.lastName,
      password: identity.password,
    },
  });
  const auth = await expectApiData<{
    user: { id: string; email: string; first_name: string; last_name: string };
    token: string;
  }>(registration, 200);
  const user = { ...auth.user, token: auth.token } as LiveUser;

  const organizationIdentity = makeOrganizationIdentity();
  const organizationResponse = await request.post("/organizations/create", {
    headers: authHeaders(user),
    data: organizationIdentity,
  });
  const organization = await expectApiData<LiveOrganization>(
    organizationResponse,
    200,
  );

  const siteName = `${process.env.E2E_SITE_NAME || "E2E Site"} ${organization.slug.slice(-6)}`;
  const siteResponse = await request.post(
    `/organizations/${organization.slug}/sites`,
    {
      headers: authHeaders(user, organization.slug),
      data: {
        name: siteName,
        use_case: "residential",
        admin_user_id: user.id,
        description: "Synthetic API E2E workspace prerequisite",
        address: "19 Marina Road, Lagos",
      },
    },
  );
  const site = await expectApiData<LiveSite>(siteResponse, 201);
  return { identity, user, organization, site };
}

test("@api-live @auth protected Place endpoints reject unauthenticated requests", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Unauthenticated API access",
    "Checking the real API's authentication boundary without creating data.",
  );

  await scenario.step(
    "Reject an unauthenticated Place register request",
    async () => {
      const response = await request.get("/admin/places");
      const body = await response.json();
      expect(response.status()).toBe(401);
      expect(body.detail).toBe("Not authenticated");
      await captureApiState(
        page,
        "Unauthenticated request rejected",
        `GET /admin/places without credentials → 401\n${body.detail}`,
      );
    },
  );
});

test("@api-live @places Site administrator can create, update, archive and restore a Place", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Place CRUD workflow",
    "Creating this scenario's own user, organization and Site.",
  );
  const { user, organization, site } = await createApiWorkspace(request);
  const headers = {
    ...authHeaders(user, organization.slug),
    "X-Site": site.id,
  };
  await captureApiState(
    page,
    "Site prerequisite ready",
    `User: ${user.email}\nOrganization: ${organization.slug}\nSite: ${site.name}`,
  );

  const placeName = `E2E Unit ${organization.slug.slice(-6)}`;
  let place!: LivePlace;
  await scenario.step(
    "Create and read a unit through the real API",
    async () => {
      const createResponse = await request.post("/admin/places", {
        headers,
        data: {
          name: placeName,
          kind: "unit",
          site_id: site.id,
          address: "Unit 01, E2E Building",
          description: "Synthetic API E2E Place",
        },
      });
      place = await expectApiData<LivePlace>(createResponse, 201);
      expect(place.site_id).toBe(site.id);

      const detailResponse = await request.get(`/admin/places/${place.id}`, {
        headers,
      });
      const detail = await expectApiData<LivePlace>(detailResponse, 200);
      expect(detail.id).toBe(place.id);
      expect(detail.name).toBe(placeName);
      await captureApiState(
        page,
        "Place created and read",
        `POST /admin/places → 201\nGET /admin/places/${place.id} → 200\nPlace: ${detail.name}\nKind: ${detail.kind}`,
      );
    },
  );

  await scenario.step(
    "Update then archive and reactivate the Place",
    async () => {
      const updateResponse = await request.patch(`/admin/places/${place.id}`, {
        headers,
        data: {
          name: `${placeName} Updated`,
          description: "Updated by live API E2E",
        },
      });
      const updated = await expectApiData<LivePlace>(updateResponse, 200);
      expect(updated.name).toBe(`${placeName} Updated`);

      const archiveResponse = await request.post(
        `/admin/places/${place.id}/archive`,
        {
          headers,
        },
      );
      const archived = await expectApiData<LivePlace>(archiveResponse, 200);
      expect(archived.is_active).toBe(false);

      const activateResponse = await request.post(
        `/admin/places/${place.id}/activate`,
        {
          headers,
        },
      );
      const active = await expectApiData<LivePlace>(activateResponse, 200);
      expect(active.is_active).toBe(true);
      await captureApiState(
        page,
        "Place update and lifecycle verified",
        `PATCH /admin/places/${place.id} → 200\nPOST /archive → 200 (inactive)\nPOST /activate → 200 (active)`,
      );
    },
  );
});

test("@api-live @modules a Site administrator can change and read module settings", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Site module settings",
    "Creating this scenario's own user, organization and Site.",
  );
  const { user, organization, site } = await createApiWorkspace(request);
  const headers = authHeaders(user, organization.slug);
  const moduleKey = "properties";

  await scenario.step(
    "Disable then re-enable the Properties module",
    async () => {
      const beforeResponse = await request.get(
        `/admin/sites/${site.id}/modules`,
        {
          headers,
        },
      );
      const before = await expectApiData<{
        site_id: string;
        modules: Array<{ key: string; enabled: boolean; supported: boolean }>;
      }>(beforeResponse, 200);
      const properties = before.modules.find((item) => item.key === moduleKey);
      expect(properties?.supported).toBe(true);
      expect(properties?.enabled).toBe(true);

      const disableResponse = await request.patch(
        `/admin/sites/${site.id}/modules`,
        { headers, data: { modules: [{ key: moduleKey, enabled: false }] } },
      );
      const disabled = await expectApiData<{
        modules: Array<{ key: string; enabled: boolean }>;
      }>(disableResponse, 200);
      expect(
        disabled.modules.find((item) => item.key === moduleKey)?.enabled,
      ).toBe(false);

      const enableResponse = await request.patch(
        `/admin/sites/${site.id}/modules`,
        { headers, data: { modules: [{ key: moduleKey, enabled: true }] } },
      );
      const enabled = await expectApiData<{
        modules: Array<{ key: string; enabled: boolean }>;
      }>(enableResponse, 200);
      expect(
        enabled.modules.find((item) => item.key === moduleKey)?.enabled,
      ).toBe(true);

      const reloadResponse = await request.get(
        `/admin/sites/${site.id}/modules`,
        {
          headers,
        },
      );
      const reloaded = await expectApiData<{
        modules: Array<{ key: string; enabled: boolean }>;
      }>(reloadResponse, 200);
      expect(
        reloaded.modules.find((item) => item.key === moduleKey)?.enabled,
      ).toBe(true);
      await captureApiState(
        page,
        "Site module setting persisted",
        `GET /admin/sites/${site.id}/modules → 200\nPATCH module disabled → 200\nPATCH module enabled → 200\nGET modules after reload → enabled`,
      );
    },
  );
});

test("@api-live @assignments a Site administrator assigns a Party to a Place", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Party assignment workflow",
    "Creating this scenario's own user, organization and Site.",
  );
  const { user, organization, site } = await createApiWorkspace(request);
  const headers = {
    ...authHeaders(user, organization.slug),
    "X-Site": site.id,
  };
  const placeName = `E2E Resident Unit ${organization.slug.slice(-6)}`;
  const placeResponse = await request.post("/admin/places", {
    headers,
    data: { name: placeName, kind: "unit", site_id: site.id },
  });
  const place = await expectApiData<LivePlace>(placeResponse, 201);
  const identity = makeIdentity();

  await scenario.step(
    "Assign a Party and verify the Site people register",
    async () => {
      const assignmentResponse = await request.post(
        `/admin/sites/${site.id}/people`,
        {
          headers,
          data: {
            place_id: place.id,
            display_name: `${identity.firstName} ${identity.lastName}`,
            email: identity.email,
            role: "resident",
          },
        },
      );
      const assignment = await expectApiData<{
        assignment_id: string;
        role: string;
        status: string;
        party: { id: string; email: string };
        place: { id: string };
      }>(assignmentResponse, 201);
      expect(assignment.role).toBe("resident");
      expect(assignment.status).toBe("active");
      expect(assignment.party.email).toBe(identity.email);
      expect(assignment.place.id).toBe(place.id);

      const peopleResponse = await request.get(
        `/admin/sites/${site.id}/people`,
        {
          headers,
        },
      );
      const people = await expectApiData<{
        people: Array<{ assignment_id: string; party: { email: string } }>;
      }>(peopleResponse, 200);
      expect(
        people.people.some(
          (item) =>
            item.assignment_id === assignment.assignment_id &&
            item.party.email === identity.email,
        ),
      ).toBe(true);
      await captureApiState(
        page,
        "Party assignment persisted",
        `POST /admin/sites/${site.id}/people → 201\nGET /admin/sites/${site.id}/people → 200\nParty: ${identity.email}\nPlace: ${place.name}`,
      );
    },
  );
});

test("@api-live @edge-cases invalid Place data is rejected by the real API", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Place validation edge case",
    "Creating this scenario's own user, organization and Site.",
  );
  const { user, organization, site } = await createApiWorkspace(request);
  const headers = {
    ...authHeaders(user, organization.slug),
    "X-Site": site.id,
  };

  await scenario.step(
    "Reject an unsupported Place kind without persisting it",
    async () => {
      const response = await request.post("/admin/places", {
        headers,
        data: {
          name: `E2E Invalid Place ${organization.slug.slice(-6)}`,
          kind: "unsupported-kind",
          site_id: site.id,
        },
      });
      const body = await response.json();
      expect(response.status()).toBe(422);
      expect(body).toHaveProperty("detail");

      const placesResponse = await request.get("/admin/places", {
        headers,
        params: { site_id: site.id, search: "E2E Invalid Place" },
      });
      const places = await expectApiData<{
        items: LivePlace[];
        total: number;
      }>(placesResponse, 200);
      expect(places.total).toBe(0);
      await captureApiState(
        page,
        "Invalid Place rejected",
        `POST /admin/places with unsupported kind → 422\nGET /admin/places?site_id=${site.id} → 200\nNo Place was persisted.`,
      );
    },
  );
});
