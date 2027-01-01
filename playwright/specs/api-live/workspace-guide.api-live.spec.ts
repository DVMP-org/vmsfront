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

interface LiveActivationMilestone {
  key: string;
  complete: boolean;
  count: number;
  first_at: string | null;
}

interface LiveSiteActivation {
  site_id: string;
  site_slug: string;
  completed: number;
  total: number;
  next_step: string | null;
  milestones: LiveActivationMilestone[];
}

interface LiveSiteModule {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  supported: boolean;
}

interface LiveSiteModuleList {
  site_id: string;
  effective_use_case: string;
  modules: LiveSiteModule[];
}

interface LiveWorkspaceContext {
  site_id: string | null;
  context_scope: string;
  modules: string[];
  module_details: Array<{
    key: string;
    label: string;
    description: string;
  }>;
}

async function createSiteWorkspace(request: APIRequestContext) {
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

  const siteName = `${process.env.E2E_SITE_NAME || "E2E Guide Site"} ${organization.slug.slice(-6)}`;
  const siteResponse = await request.post(
    `/organizations/${organization.slug}/sites`,
    {
      headers: authHeaders(user, organization.slug),
      data: {
        name: siteName,
        use_case: "residential",
        admin_user_id: user.id,
        description: "Synthetic API E2E workspace-guide prerequisite",
        address: "19 Marina Road, Lagos",
      },
    },
  );
  const site = await expectApiData<LiveSite>(siteResponse, 201);
  return { user, organization, site };
}

test("@api-live @workspace-guide guide reads module-gated Site activation, context copy and saved state", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Workspace guide contract",
    "Provisioning a fresh user, organization and Site for this scenario.",
  );
  const { user, organization, site } = await createSiteWorkspace(request);
  const siteHeaders = {
    ...authHeaders(user, organization.slug),
    "X-Site": site.id,
  };
  await captureApiState(
    page,
    "Site prerequisite ready",
    `User: ${user.email}\nOrganization: ${organization.slug}\nSite: ${site.name}`,
  );

  await scenario.step("read the new Site activation milestones", async () => {
    const response = await request.get(`/admin/sites/${site.id}/activation`, {
      headers: siteHeaders,
    });
    const activation = await expectApiData<LiveSiteActivation>(response, 200);
    expect(activation.site_id).toBe(site.id);
    expect(activation.site_slug).toBeTruthy();
    expect(activation.completed).toBe(0);
    expect(activation.total).toBe(5);
    expect(activation.next_step).toBe("place");
    expect(activation.milestones.map((milestone) => milestone.key)).toEqual([
      "place",
      "person",
      "access",
      "billing",
      "maintenance",
    ]);
    expect(
      activation.milestones.every(
        (milestone) =>
          milestone.complete === false &&
          milestone.count === 0 &&
          milestone.first_at === null,
      ),
    ).toBe(true);
    await captureApiState(
      page,
      "Site activation read",
      `GET /admin/sites/${site.id}/activation → 200\nCompleted: ${activation.completed}/${activation.total}\nNext step: ${activation.next_step}`,
    );
  });

  await scenario.step("read Site modules and context module copy", async () => {
    const modulesResponse = await request.get(
      `/admin/sites/${site.id}/modules`,
      { headers: siteHeaders },
    );
    const moduleList = await expectApiData<LiveSiteModuleList>(
      modulesResponse,
      200,
    );
    expect(moduleList.site_id).toBe(site.id);
    expect(moduleList.effective_use_case).toBe("residential");
    const properties = moduleList.modules.find(
      (module) => module.key === "properties",
    );
    expect(properties?.enabled).toBe(true);
    expect(properties?.supported).toBe(true);
    const assistant = moduleList.modules.find(
      (module) => module.key === "ai_assistant",
    );
    expect(assistant?.supported).toBe(true);
    expect(assistant?.enabled).toBe(false);

    const contextResponse = await request.get(
      `/workspace/context?site_id=${site.id}`,
      { headers: authHeaders(user, organization.slug) },
    );
    const context = await expectApiData<LiveWorkspaceContext>(
      contextResponse,
      200,
    );
    expect(context.site_id).toBe(site.id);
    expect(context.context_scope).toBe("administration");
    expect(context.modules).toContain("properties");
    expect(context.modules).toContain("maintenance");
    expect(
      context.module_details.map((detail) => detail.key).sort(),
    ).toEqual([...context.modules].sort());
    const propertiesDetail = context.module_details.find(
      (detail) => detail.key === "properties",
    );
    expect(propertiesDetail?.label).toBe("Property management");
    expect(propertiesDetail?.description).toEqual(expect.any(String));
    expect(propertiesDetail?.description.length).toBeGreaterThan(0);
    await captureApiState(
      page,
      "Workspace context module copy read",
      `GET /admin/sites/${site.id}/modules → 200\nGET /workspace/context?site_id=${site.id} → 200\nModules: ${context.modules.length}\nDetails: ${context.module_details.map((detail) => detail.label).join(", ")}`,
    );
  });

  await scenario.step("record a real Place and re-read activation", async () => {
    const placeName = `E2E Guide Unit ${organization.slug.slice(-6)}`;
    const placeResponse = await request.post("/admin/places", {
      headers: siteHeaders,
      data: {
        name: placeName,
        kind: "unit",
        site_id: site.id,
        address: "Unit 01, E2E Guide Building",
        description: "Synthetic API E2E Place for activation",
      },
    });
    const place = await expectApiData<LivePlace>(placeResponse, 201);
    expect(place.site_id).toBe(site.id);

    const response = await request.get(`/admin/sites/${site.id}/activation`, {
      headers: siteHeaders,
    });
    const activation = await expectApiData<LiveSiteActivation>(response, 200);
    const placeMilestone = activation.milestones.find(
      (milestone) => milestone.key === "place",
    );
    expect(placeMilestone?.complete).toBe(true);
    expect(placeMilestone?.count).toBeGreaterThanOrEqual(1);
    expect(placeMilestone?.first_at).toBeTruthy();
    expect(activation.completed).toBe(1);
    expect(activation.next_step).toBe("person");
    await captureApiState(
      page,
      "Activation advanced by a Place",
      `POST /admin/places → 201\nGET /admin/sites/${site.id}/activation → 200\nCompleted: ${activation.completed}/${activation.total}\nNext step: ${activation.next_step}`,
    );
  });

  await scenario.step(
    "switching a module off removes it from activation and context",
    async () => {
      const updateResponse = await request.patch(
        `/admin/sites/${site.id}/modules`,
        {
          headers: siteHeaders,
          data: { modules: [{ key: "billing", enabled: false }] },
        },
      );
      const updated = await expectApiData<LiveSiteModuleList>(
        updateResponse,
        200,
      );
      expect(
        updated.modules.find((module) => module.key === "billing")?.enabled,
      ).toBe(false);

      const activationResponse = await request.get(
        `/admin/sites/${site.id}/activation`,
        { headers: siteHeaders },
      );
      const activation = await expectApiData<LiveSiteActivation>(
        activationResponse,
        200,
      );
      expect(activation.total).toBe(4);
      expect(activation.milestones.map((milestone) => milestone.key)).not.toContain(
        "billing",
      );

      const contextResponse = await request.get(
        `/workspace/context?site_id=${site.id}`,
        { headers: authHeaders(user, organization.slug) },
      );
      const context = await expectApiData<LiveWorkspaceContext>(
        contextResponse,
        200,
      );
      expect(context.modules).not.toContain("billing");
      expect(
        context.module_details.map((detail) => detail.key),
      ).not.toContain("billing");
      await captureApiState(
        page,
        "Disabled module left the guide data",
        `PATCH /admin/sites/${site.id}/modules → 200\nGET /admin/sites/${site.id}/activation → 200 (${activation.total} milestones)\nGET /workspace/context → 200 (no billing)`,
      );
    },
  );

  await scenario.step("guide dismissal persists in the user preference", async () => {
    const record = {
      dismissedAt: "2027-01-01T09:00:00.000Z",
      lastStep: 1,
    };
    const saveResponse = await request.put("/user/preference", {
      headers: authHeaders(user),
      data: { key: "workspace-guide.v1", value: { [`site:${site.id}`]: record } },
    });
    const saved = await expectApiData<{
      key: string;
      exists: boolean;
      value: Record<string, unknown>;
    }>(saveResponse, 200);
    expect(saved.exists).toBe(true);

    const readResponse = await request.get(
      "/user/preference?key=workspace-guide.v1",
      { headers: authHeaders(user) },
    );
    const stored = await expectApiData<{
      key: string;
      exists: boolean;
      value: Record<string, { dismissedAt?: string; lastStep?: number }>;
    }>(readResponse, 200);
    expect(stored.key).toBe("workspace-guide.v1");
    expect(stored.exists).toBe(true);
    expect(stored.value[`site:${site.id}`]).toMatchObject(record);
    await captureApiState(
      page,
      "Guide state persisted",
      `PUT /user/preference → 200\nGET /user/preference?key=workspace-guide.v1 → 200\nRecord: site:${site.id} dismissed at step ${record.lastStep}`,
    );
  });
});
