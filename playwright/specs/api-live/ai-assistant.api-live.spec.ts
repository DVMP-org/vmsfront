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

async function createSiteAdmin(request: APIRequestContext) {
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

  const organizationResponse = await request.post("/organizations/create", {
    headers: authHeaders(user),
    data: makeOrganizationIdentity(),
  });
  const organization = await expectApiData<LiveOrganization>(
    organizationResponse,
    200,
  );
  const siteResponse = await request.post(
    `/organizations/${organization.slug}/sites`,
    {
      headers: authHeaders(user, organization.slug),
      data: {
        name: `E2E Assistant Site ${organization.slug.slice(-6)}`,
        use_case: "residential",
        admin_user_id: user.id,
        description: "Synthetic assistant API E2E prerequisite",
        address: "19 Marina Road, Lagos",
      },
    },
  );
  const site = await expectApiData<LiveSite>(siteResponse, 201);
  return { user, organization, site };
}

test("@api-live @assistant an authorized Site admin receives the setup boundary from the real chat API", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Assistant API setup requirement",
    "Creating a synthetic user, organization, and Site in an isolated test database.",
  );
  const { user, organization, site } = await createSiteAdmin(request);

  await scenario.step(
    "Require the organization chat integration without calling an external provider",
    async () => {
      const response = await request.post("/admin/ai-assistant/chat", {
        headers: {
          ...authHeaders(user, organization.slug),
          "X-Site": site.id,
        },
        data: {
          conversation_id: null,
          message: "How do invitations work?",
        },
      });
      const body = await response.json();

      expect(response.status()).toBe(503);
      expect(body.success).toBe(false);
      expect(body.status_code).toBe(503);
      expect(body.data.message).toContain(
        "Configure and enable the organization AI chat integration.",
      );
      await captureApiState(
        page,
        "Chat integration required",
        `POST /admin/ai-assistant/chat → 503\n${body.data.message}\nNo external provider call was made.`,
      );
    },
  );
});
