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

async function createEmployeeWorkspace(request: APIRequestContext) {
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

  const siteResponse = await request.post(
    `/organizations/${organization.slug}/sites`,
    {
      headers: authHeaders(user, organization.slug),
      data: {
        name: `E2E Employee Site ${organization.slug.slice(-6)}`,
        use_case: "residential",
        admin_user_id: user.id,
        description: "Synthetic API E2E employee prerequisite",
        address: "19 Marina Road, Lagos",
      },
    },
  );
  const site = await expectApiData<LiveSite>(siteResponse, 201);
  return { user, organization, site };
}

test("@api-live @employees Site administrator can register and read a Site employee", async ({
  page,
  request,
  scenario,
}) => {
  await captureApiState(
    page,
    "Site employee register",
    "Creating this scenario's own user, organization, and Site.",
  );
  const { user, organization, site } = await createEmployeeWorkspace(request);
  const headers = {
    ...authHeaders(user, organization.slug),
    "X-Site": site.id,
  };

  const email = `employee.${organization.slug}@example.test`;
  const employeeNumber = `EMP-${organization.slug.slice(-6).toUpperCase()}`;
  await scenario.step("Register an employee through the real API", async () => {
    const response = await request.post(`/admin/sites/${site.id}/employees`, {
      headers,
      data: {
        display_name: "E2E Security Officer",
        email,
        employee_number: employeeNumber,
        status: "active",
      },
    });
    const employee = await expectApiData<{
      id: string;
      site_id: string;
      employee_number: string;
      status: string;
      user: { email: string; name?: string; first_name?: string };
    }>(response, 201);

    expect(employee.site_id).toBe(site.id);
    expect(employee.employee_number).toBe(employeeNumber);
    expect(employee.status).toBe("active");
    expect(employee.user.email).toBe(email);

    const readResponse = await request.get(
      `/admin/sites/${site.id}/employees/${employee.id}`,
      { headers },
    );
    const readEmployee = await expectApiData<{
      id: string;
      site_id: string;
      employee_number: string;
      status: string;
    }>(readResponse, 200);
    expect(readEmployee.id).toBe(employee.id);
    expect(readEmployee.site_id).toBe(site.id);

    const listResponse = await request.get(
      `/admin/sites/${site.id}/employees`,
      { headers },
    );
    const register = await expectApiData<{
      employees: Array<{ id: string; employee_number: string; status: string }>;
    }>(listResponse, 200);
    expect(register.employees).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: employee.id,
          employee_number: employeeNumber,
          status: "active",
        }),
      ]),
    );

    const workforceResponse = await request.get(
      `/admin/sites/${site.id}/workforce/overview`,
      { headers },
    );
    const workforce = await expectApiData<{
      expired_badges: number;
      alerts: Array<{ kind: string }>;
    }>(workforceResponse, 200);
    expect(workforce.expired_badges).toBe(0);
    expect(workforce.alerts).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "expired_badges" }),
      ]),
    );

    await captureApiState(
      page,
      "Site employee and workforce overview persisted",
      `POST /admin/sites/${site.id}/employees → 201\nGET employee detail → 200\nGET employee register → 200\nGET workforce overview → 200, expired_badges ${workforce.expired_badges}\nEmployee: ${employeeNumber}`,
    );
  });
});
