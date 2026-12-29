import { expect, test } from "../../fixtures/test";
import type { APIRequestContext } from "@playwright/test";
import {
  authHeaders,
  captureApiState,
  expectApiData,
  makeIdentity,
  makeOrganizationIdentity,
  type LiveOrganization,
  type LiveUser,
} from "./helpers";

async function createOrganization(request: APIRequestContext, user: LiveUser) {
  const response = await request.post("/organizations/create", {
    headers: authHeaders(user),
    data: makeOrganizationIdentity(),
  });
  return expectApiData<LiveOrganization>(response, 200);
}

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
  return { ...data.user, token: data.token } as LiveUser;
}

test("@api-live @knowledge upload, processing lifecycle and tenant isolation use the real API", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Knowledge upload API",
    "Creating a synthetic user and two organizations for isolated scope checks.",
  );
  const user = await registerUser(request);
  const organization = await createOrganization(request, user);
  const otherOrganization = await createOrganization(request, user);
  const headers = authHeaders(user, organization.slug);
  const file = Buffer.from("Synthetic resident handbook for API E2E.", "utf8");

  let documentId = "";
  let versionId = "";
  await scenario.step("Upload tagged synthetic knowledge", async () => {
    const response = await request.post("/admin/knowledge-documents", {
      headers,
      multipart: {
        file: {
          name: "resident-handbook.txt",
          mimeType: "text/plain",
          buffer: file,
        },
        title: "Synthetic resident handbook",
        tags: JSON.stringify(["synthetic", "resident-policy"]),
      },
    });
    const uploaded = await expectApiData<{
      id: string;
      scope: string;
      latest_version: { id: string; status: string; tags: string[] };
    }>(response, 202);
    documentId = uploaded.id;
    versionId = uploaded.latest_version.id;
    expect(uploaded.scope).toBe("organization");
    expect(uploaded.latest_version.status).toBe("queued");
    expect(uploaded.latest_version.tags).toEqual([
      "synthetic",
      "resident-policy",
    ]);
  });

  await scenario.step(
    "Read the lifecycle and verify tenant isolation",
    async () => {
      const list = await expectApiData<Array<{ id: string }>>(
        await request.get("/admin/knowledge-documents", { headers }),
        200,
      );
      expect(list.map((row) => row.id)).toContain(documentId);

      const detail = await expectApiData<{ versions: Array<{ id: string }> }>(
        await request.get(`/admin/knowledge-documents/${documentId}`, {
          headers,
        }),
        200,
      );
      expect(detail.versions.map((version) => version.id)).toContain(versionId);

      const otherHeaders = authHeaders(user, otherOrganization.slug);
      const otherList = await expectApiData<Array<{ id: string }>>(
        await request.get("/admin/knowledge-documents", {
          headers: otherHeaders,
        }),
        200,
      );
      expect(otherList).toEqual([]);
      const concealed = await request.get(
        `/admin/knowledge-documents/${documentId}`,
        {
          headers: otherHeaders,
        },
      );
      expect(concealed.status()).toBe(404);

      await captureApiState(
        page,
        "Tenant-scoped document lifecycle",
        `Upload: 202 queued\nList/detail: visible to ${organization.slug}\nOther organization (${otherOrganization.slug}): empty list, detail returns 404`,
      );
    },
  );
});
