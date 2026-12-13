import { expect, test } from "../../fixtures/test";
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

test("@api-live @charges a Site charge definition reports its scheduled activity", async ({
  page,
  request,
  scenario,
}) => {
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
        name: `Charge activity ${organization.slug.slice(-6)}`,
        use_case: "residential",
        admin_user_id: user.id,
        description: "Synthetic API E2E charge activity Site",
        address: "19 Marina Road, Lagos",
      },
    },
  );
  const site = await expectApiData<LiveSite>(siteResponse, 201);
  const headers = {
    ...authHeaders(user, organization.slug),
    "X-Site": site.id,
  };

  let summary: {
    definition_id: string;
    currency: string;
    assignment_count: number;
    active_assignment_count: number;
    schedule_count: number;
    scheduled_schedule_count: number;
    paid_schedule_count: number;
    billed_amount: string;
    paid_amount: string;
    outstanding_amount: string;
  };

  await scenario.step(
    "Create a charge assignment and read its ledger summary",
    async () => {
      const placeResponse = await request.post("/admin/places", {
        headers,
        data: {
          name: `Activity Unit ${organization.slug.slice(-6)}`,
          kind: "unit",
          site_id: site.id,
          address: "Unit 01, E2E Building",
          description: "Synthetic charge activity Place",
        },
      });
      const place = await expectApiData<{ id: string }>(placeResponse, 201);

      const definitionResponse = await request.post(
        "/admin/charges/definitions",
        {
          headers,
          data: {
            site_id: site.id,
            name: `Activity charge ${organization.slug.slice(-6)}`,
            description: "Synthetic one-time activity charge",
            amount: "12500.00",
            currency: "NGN",
            recurrence: "one_time",
          },
        },
      );
      const definition = await expectApiData<{ id: string }>(
        definitionResponse,
        201,
      );

      const assignmentResponse = await request.post(
        "/admin/charges/assignments",
        {
          headers,
          data: {
            charge_definition_id: definition.id,
            target_place_id: place.id,
          },
        },
      );
      const assignment = await expectApiData<{ id: string }>(
        assignmentResponse,
        201,
      );

      const assignmentListUrl = new URLSearchParams({
        charge_definition_id: definition.id,
        search: `Activity Unit ${organization.slug.slice(-6)}`,
      });
      const assignmentListResponse = await request.get(
        `/admin/charges/assignments?${assignmentListUrl}`,
        { headers },
      );
      const assignmentList = await expectApiData<{
        total: number;
        items: Array<{ id: string }>;
      }>(assignmentListResponse, 200);
      expect(assignmentList.total).toBe(1);
      expect(assignmentList.items[0]?.id).toBe(assignment.id);

      const activityResponse = await request.get(
        `/admin/charges/definitions/${definition.id}/activity`,
        { headers },
      );
      summary = await expectApiData(activityResponse, 200);
      expect(summary).toMatchObject({
        definition_id: definition.id,
        currency: "NGN",
        assignment_count: 1,
        active_assignment_count: 1,
        schedule_count: 1,
        scheduled_schedule_count: 1,
        paid_schedule_count: 0,
        billed_amount: "12500.00",
        paid_amount: "0.00",
        outstanding_amount: "12500.00",
      });
    },
  );

  await captureApiState(
    page,
    "Charge definition activity verified",
    `Assignments: ${summary.assignment_count}\nScheduled: ${summary.scheduled_schedule_count}\nPaid: ${summary.paid_amount} ${summary.currency}\nOutstanding: ${summary.outstanding_amount} ${summary.currency}`,
  );
});
