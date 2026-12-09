import { expect, test } from "../../fixtures/test";
import type { APIRequestContext } from "@playwright/test";
import {
  authHeaders,
  captureApiState,
  expectApiData,
  makeIdentity,
  makeOrganizationIdentity,
  type LiveOrganization,
  type LiveSite,
  type LiveUser,
} from "./helpers";

async function registerUser(request: APIRequestContext) {
  const identity = makeIdentity();
  const response = await request.post("/auth/register", {
    data: {
      email: identity.email,
      first_name: identity.firstName,
      last_name: identity.lastName,
      password: identity.password,
    },
  });
  const data = await expectApiData<{
    user: { id: string; email: string; first_name: string; last_name: string };
    token: string;
  }>(response, 200);
  return { identity, user: { ...data.user, token: data.token } as LiveUser };
}

async function createOrganization(request: APIRequestContext, user: LiveUser) {
  const organizationIdentity = makeOrganizationIdentity();
  const response = await request.post("/organizations/create", {
    headers: authHeaders(user),
    data: organizationIdentity,
  });
  const organization = await expectApiData<LiveOrganization>(response, 200);
  expect(organization.slug).toBe(organizationIdentity.slug);
  return organization;
}

async function createFirstSite(
  request: APIRequestContext,
  user: LiveUser,
  organization: LiveOrganization,
) {
  const siteName = `${process.env.E2E_SITE_NAME || "E2E First Site"} ${organization.slug.slice(-6)}`;
  const response = await request.post(
    `/organizations/${organization.slug}/sites`,
    {
      headers: authHeaders(user, organization.slug),
      data: {
        name: siteName,
        use_case: "residential",
        admin_user_id: user.id,
        description: "Synthetic API E2E first Site",
        address: "19 Marina Road, Lagos",
      },
    },
  );
  const site = await expectApiData<LiveSite>(response, 201);
  expect(site.name).toBe(siteName);
  expect(site.organization_id).toBe(organization.id);
  return site;
}

test("@api-live @auth registration, login and token verification use the real API", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Registration and sign-in",
    "Waiting for the live API workflow to begin.",
  );
  let user!: LiveUser;
  let password = "";

  await scenario.step("Register a unique synthetic user", async () => {
    const created = await registerUser(request);
    user = created.user;
    password = created.identity.password;
    expect(user.email).toContain("@");
    expect(user.id).toBeTruthy();
    expect(user.token).toBeTruthy();
    await captureApiState(
      page,
      "Account registered",
      `POST /auth/register → 200\nUser: ${user.email}\nUser ID: ${user.id}`,
    );
  });

  await scenario.step("Sign in and verify the issued identity", async () => {
    const loginResponse = await request.post("/auth/login", {
      data: { email: user.email, password },
    });
    const login = await expectApiData<{
      user: { id: string; email: string };
      token: string;
    }>(loginResponse, 200);
    expect(login.user.id).toBe(user.id);
    expect(login.user.email).toBe(user.email);
    expect(login.token).toBeTruthy();

    const verifyResponse = await request.get("/auth/verify", {
      headers: { Authorization: `Bearer ${login.token}` },
    });
    const verified = await expectApiData<{
      user: { id: string; email: string };
    }>(verifyResponse, 200);
    expect(JSON.stringify(verified)).toContain(user.id);
    await captureApiState(
      page,
      "Identity verified",
      `POST /auth/login → 200\nGET /auth/verify → 200\nUser: ${user.email}`,
    );
  });
});

test("@api-live @onboarding organization creation and first Site persist independently", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Organization onboarding",
    "Preparing a fresh user for this independent scenario.",
  );
  const { user } = await registerUser(request);
  await captureApiState(
    page,
    "Synthetic account ready",
    `POST /auth/register → 200\nUser: ${user.email}`,
  );

  let organization!: LiveOrganization;
  await scenario.step(
    "Create the organization and confirm membership",
    async () => {
      organization = await createOrganization(request, user);
      expect(organization.needs_first_site).toBe(true);

      const membershipResponse = await request.get("/organizations/me", {
        headers: authHeaders(user),
      });
      const organizations = await expectApiData<LiveOrganization[]>(
        membershipResponse,
        200,
      );
      expect(organizations.some((item) => item.id === organization.id)).toBe(
        true,
      );
      await captureApiState(
        page,
        "Organization created",
        `POST /organizations/create → 200\nGET /organizations/me → 200\nOrganization: ${organization.name}\nSlug: ${organization.slug}`,
      );
    },
  );

  await scenario.step("Create and read the first Site", async () => {
    const site = await createFirstSite(request, user, organization);
    const treeResponse = await request.get(
      `/organizations/${organization.slug}/sites/tree`,
      { headers: authHeaders(user, organization.slug) },
    );
    const sites = await expectApiData<LiveSite[]>(treeResponse, 200);
    expect(sites.some((item) => item.id === site.id)).toBe(true);
    await captureApiState(
      page,
      "First Site created",
      `POST /organizations/${organization.slug}/sites → 201\nGET /organizations/${organization.slug}/sites/tree → 200\nSite: ${site.name}\nSite ID: ${site.id}`,
    );
  });
});
