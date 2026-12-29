import type { BrowserContext, Page, Route } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";
import {
  installCanonicalApi,
  seedSession,
  type FixtureOptions,
} from "./canonical-api";

type Json = Record<string, unknown>;
type DomainUseCase = "residential" | "commercial" | "hospitality" | "mixed_use";

const SITE_ID = "site-harbour";
const ORGANIZATION_ID = "org-harbour";
const ADDRESS = "19 Marina Road, Lagos";
const SITE_TIMEZONE = "Africa/Lagos";
const NOW = "2026-12-28T09:00:00Z";

function record(value: unknown): Json {
  return value && typeof value === "object" ? (value as Json) : {};
}

function searchMatches(item: Json, search: string | null) {
  if (!search) return true;
  const needle = search.toLowerCase();
  return Object.values(item).some((value) =>
    String(value ?? "")
      .toLowerCase()
      .includes(needle),
  );
}

function paginated(
  items: Json[],
  pageNumber = 1,
  pageSize = 25,
): Json {
  const total = items.length;
  const totalPages = total ? Math.ceil(total / pageSize) : 0;
  const start = (pageNumber - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: pageNumber,
    page_size: pageSize,
    total,
    total_pages: totalPages,
    has_next: start + pageSize < total,
    has_previous: pageNumber > 1,
  };
}

function listResponse(route: Route, url: URL, items: Json[]) {
  const pageNumber = Number(url.searchParams.get("page") || 1);
  const pageSize = Number(url.searchParams.get("page_size") || 25);
  return fulfill(route, paginated(items, pageNumber, pageSize));
}

async function fulfill(route: Route, data: unknown, status = 200) {
  const origin = route.request().headers().origin;
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: {
      ...(origin ? { "access-control-allow-origin": origin } : {}),
      "access-control-allow-credentials": "true",
    },
    body: JSON.stringify({ success: true, data }),
  });
}

function siteName(domain: DomainUseCase) {
  switch (domain) {
    case "residential":
      return "Harbour Residences";
    case "commercial":
      return "Harbour Offices";
    case "hospitality":
      return "Harbour Hotel";
    default:
      return "Harbour Court";
  }
}

function makeSite(domain: DomainUseCase): Json {
  return {
    id: SITE_ID,
    organization_id: ORGANIZATION_ID,
    parent_site_id: null,
    name: siteName(domain),
    slug: `harbour-${domain.replace("_", "-")}`,
    use_case: domain,
    description: `${domain.replace("_", " ")} operations`,
    address: ADDRESS,
    timezone: SITE_TIMEZONE,
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function makePlace(
  domain: DomainUseCase,
  id: string,
  name: string,
  kind: string,
  parentId: string | null,
  buildingType: string | null = null,
): Json {
  return {
    id,
    site_id: SITE_ID,
    parent_id: parentId,
    name,
    slug: id,
    kind,
    building_type: buildingType,
    use_case: domain,
    description: `${name} description`,
    address: ADDRESS,
    is_active: true,
    updated_at: "2026-11-08T04:20:00Z",
    ancestors: [],
    children: [],
  };
}

function makeParty(
  id: string,
  displayName: string,
  email: string,
  kind = "person",
): Json {
  return {
    id,
    kind,
    display_name: displayName,
    email,
    is_active: true,
    organization_id: ORGANIZATION_ID,
    user_id: null,
    avatar_url: null,
  };
}

function makeRelationship(
  id: string,
  place: Json,
  party: Json,
  role: string,
  status: string,
  effectiveFrom = "2026-01-01T00:00:00Z",
  effectiveTo: string | null = null,
): Json {
  return {
    id,
    place_id: place.id,
    party_id: party.id,
    role,
    status,
    effective_from: effectiveFrom,
    effective_to: effectiveTo,
    created_at: effectiveFrom,
    updated_at: "2026-12-20T09:00:00Z",
    party,
    place,
  };
}

function makeCharge(domain: DomainUseCase, place: Json, party: Json) {
  const definition = {
    id: `charge-${domain}-1`,
    site_id: SITE_ID,
    name: `${domain} monthly charge`,
    description: "Recurring service charge",
    amount: "25000.00",
    currency: "NGN",
    recurrence: "monthly",
    is_active: true,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
  };
  const assignment = {
    id: `assignment-${domain}-1`,
    charge_definition_id: definition.id,
    charge_definition: definition,
    target_place: { id: place.id, name: place.name },
    target_place_id: place.id,
    current_responsibility: {
      id: `responsibility-${domain}-1`,
      responsible_party: {
        id: party.id,
        display_name: party.display_name,
        email: party.email,
      },
      responsible_party_id: party.id,
      effective_from: "2026-01-01T00:00:00Z",
    },
    outstanding_amount: "12500.00",
    status: "active",
    schedule_count: 3,
    open_schedule_count: 1,
    next_due_date: "2026-12-15",
  };
  return { definition, assignment };
}

function makeLease(
  domain: DomainUseCase,
  id: string,
  place: Json,
  party: Json,
  status = "active",
): Json {
  return {
    id,
    organization_id: ORGANIZATION_ID,
    site_id: SITE_ID,
    place_id: place.id,
    party_id: party.id,
    reference: `AGR-${id.slice(-3).toUpperCase()}`,
    kind: domain === "residential" ? "tenancy" : "lease",
    status,
    starts_at: "2026-01-01T00:00:00Z",
    ends_at: "2026-12-31T23:59:59Z",
    rent_amount: "180000.00",
    currency: "NGN",
    rent_cadence: "monthly",
    deposit_amount: "180000.00",
    deposit_held: "180000.00",
    notice_days: 30,
    notes: "Synthetic acceptance agreement",
    signed_at: "2026-01-01T00:00:00Z",
    accepted_at: "2026-01-01T00:00:00Z",
    accepted_by_party_id: party.id,
    terminated_on: null,
    termination_reason: null,
    renewed_from_id: null,
    renewal_lease_id: null,
    renewal_lease_status: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    place_name: place.name,
    party_name: party.display_name,
    charge_lines: [
      {
        id: `lease-line-${id}`,
        name: "Monthly rent",
        amount: "180000.00",
        currency: "NGN",
        recurrence: "monthly",
        accepted_recurrence: "monthly",
        first_due_date: "2026-01-01",
        installment_count: 12,
        installment_amount: "15000.00",
        last_installment_amount: "15000.00",
        create_definition: true,
        charge_definition_id: `charge-${domain}-1`,
        charge_assignment_id: `assignment-${domain}-1`,
        status: "applied",
        created_at: "2026-01-01T00:00:00Z",
      },
    ],
    documents: [],
    document_folders: [],
  };
}

function makeMaintenance(
  domain: DomainUseCase,
  id: string,
  place: Json,
  title: string,
  category: string,
  status = "assigned",
  priority = "high",
): Json {
  return {
    id,
    site_id: SITE_ID,
    place: { id: place.id, name: place.name, kind: place.kind },
    domain,
    request_type: "request",
    category,
    title,
    description: "Synthetic maintenance request for the domain journey.",
    priority,
    status,
    assigned_to_employee: {
      id: `employee-${domain}-1`,
      user_id: `employee-user-${domain}-1`,
      display_name: "Sam Maintainer",
      email: "maintainer@example.test",
      avatar_url: null,
      employee_number: "OPS-001",
    },
    reported_by: null,
    created_by_site_admin: null,
    contractor: null,
    approval_status: "not_required",
    scheduled_for: null,
    due_at: "2026-12-30T12:00:00Z",
    resolved_at: null,
    closed_at: null,
    resolution_notes: null,
    cost_estimate: null,
    actual_cost: null,
    currency: "NGN",
    requires_access_authorization: domain === "residential",
    affects_room_availability: domain === "hospitality",
    expense_allocation_required: domain === "mixed_use",
    created_at: "2026-12-20T09:00:00Z",
    updated_at: "2026-12-20T09:00:00Z",
    attachment_count: 0,
    attachment_thumbnail: null,
    activities: [],
  };
}

function makeInvitation(place: Json, hostName: string): Json {
  return {
    id: "invitation-journey-1",
    created_by_user_id: null,
    created_by_site_admin_id: `site-admin-${SITE_ID}`,
    host_party_id: "party-host-1",
    site_id: SITE_ID,
    destination_place_id: place.id,
    code: "VIS-2048",
    qr_code_url: null,
    status: "ready",
    display_status: "ready",
    valid_from: "2026-12-28T08:00:00Z",
    valid_to: "2026-12-30T18:00:00Z",
    max_uses: 2,
    uses_count: 0,
    purpose: "Family visit",
    additional_information: null,
    requested_at: "2026-12-27T06:00:00Z",
    decided_at: null,
    host_party: { display_name: hostName },
    destination_place: {
      id: place.id,
      name: place.name,
      kind: place.kind,
      address: place.address,
    },
    guests: [
      {
        id: "guest-visitor-1",
        display_name_snapshot: "Maya Okafor",
        email_snapshot: "maya@example.test",
        phone_snapshot: "+2348010000101",
        suffix: "001",
        state: "not_checked_in",
        has_checked_in: false,
      },
    ],
  };
}

function makeVisitorRow(place: Json, hostName: string): Json {
  return {
    guest_id: "guest-visitor-1",
    invitation_id: "invitation-journey-1",
    code: "VIS-2048",
    suffix: "001",
    guest_name: "Maya Okafor",
    email: "maya@example.test",
    phone: "+2348010000101",
    host_name: hostName,
    destination_name: place.name,
    valid_to: "2026-12-30T18:00:00Z",
    guest_state: "not_checked_in",
    status: "pending",
    authorization_status: "ready",
  };
}

function makeEmployee(domain: DomainUseCase): Json {
  const employeeRole = {
    id: `employee-role-${domain}`,
    name: "Site operator",
    code: "site_operator",
    audience: "employee",
    domain: "operations",
    permissions: [],
    permissions_parsed: [],
    maintenance_categories: ["electrical", "plumbing", "hvac"],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
  return {
    id: `employee-${domain}-1`,
    organization_id: ORGANIZATION_ID,
    site_id: SITE_ID,
    employee_number: "OPS-001",
    status: "active",
    started_at: "2026-01-01T00:00:00Z",
    ended_at: null,
    roles: [employeeRole],
    effective_permissions: [],
    maintenance_categories: ["electrical", "plumbing", "hvac"],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    user: {
      id: `employee-user-${domain}-1`,
      first_name: "Sam",
      last_name: "Maintainer",
      name: "Sam Maintainer",
      email: "maintainer@example.test",
      phone: null,
      address: null,
      location: null,
      is_active: true,
      email_verified_at: "2026-01-01T00:00:00Z",
      avatar_url: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  };
}

export interface DomainJourney {
  domain: DomainUseCase;
  canonical: FixtureOptions;
  session: Parameters<typeof seedSession>[1];
  data: DomainJourneyData;
}

export interface DomainJourneyData {
  domain: DomainUseCase;
  sites: Json[];
  places: Json[];
  relationships: Json[];
  invitations: Json[];
  visitorRows: Json[];
  gates: Json[];
  employees: Json[];
  announcements: Json[];
  maintenance: Json[];
  placeGroups: Json[];
  contractors: Json[];
  rooms: Json[];
  stays: Json[];
  guestDetails: Json[];
  housekeeping: Json[];
  serviceRequests: Json[];
  folios: Record<string, Json>;
  facilities: Json[];
  allocations: Json[];
}

function baseData(domain: DomainUseCase): DomainJourneyData {
  return {
    domain,
    sites: [],
    places: [],
    relationships: [],
    invitations: [],
    visitorRows: [],
    gates: [],
    employees: [],
    announcements: [],
    maintenance: [],
    placeGroups: [],
    contractors: [],
    rooms: [],
    stays: [],
    guestDetails: [],
    housekeeping: [],
    serviceRequests: [],
    folios: {},
    facilities: [],
    allocations: [],
  };
}

function buildDomainData(domain: DomainUseCase): DomainJourneyData {
  const data = baseData(domain);
  const site = makeSite(domain);
  data.sites = [site];
  data.employees = [makeEmployee(domain)];

  const employee = record(data.employees[0]);
  const employeeUser = record(employee.user);
  const assignedEmployee = {
    id: employee.id,
    user_id: employeeUser.id,
    display_name: employeeUser.name,
    email: employeeUser.email,
    avatar_url: null,
    employee_number: employee.employee_number,
  };

  const addMaintenance = (
    id: string,
    place: Json,
    title: string,
    category: string,
    status = "assigned",
  ) => {
    const request = makeMaintenance(domain, id, place, title, category, status);
    request.assigned_to_employee = assignedEmployee;
    data.maintenance.push(request);
    return request;
  };

  if (domain === "residential") {
    const building = makePlace(
      domain,
      "place-residential-building",
      "Harbour Court",
      "building",
      null,
    );
    const flat = makePlace(
      domain,
      "place-residential-unit-2b",
      "Flat 2B",
      "unit",
      building.id as string,
      "apartment",
    );
    const flatFour = makePlace(
      domain,
      "place-residential-unit-4b",
      "Apartment 4B",
      "unit",
      building.id as string,
      "apartment",
    );
    data.places = [building, flat, flatFour];
    const resident = makeParty(
      "party-resident-1",
      "Ada Resident",
      "ada.resident@example.test",
    );
    const pendingResident = makeParty(
      "party-resident-2",
      "Tunde Balogun",
      "tunde.balogun@example.test",
    );
    data.relationships = [
      makeRelationship(
        "relationship-resident-1",
        flat,
        resident,
        "tenant",
        "active",
      ),
      makeRelationship(
        "relationship-resident-pending",
        flatFour,
        pendingResident,
        "resident",
        "pending",
      ),
    ];
    data.invitations = [makeInvitation(flat, "Ada Resident")];
    data.visitorRows = [makeVisitorRow(flat, "Ada Resident")];
    data.gates = [
      {
        id: "gate-residential-1",
        name: "Main Gate",
        slug: "main-gate",
        site_id: SITE_ID,
        is_default: true,
        admin_ids: [],
        dependency_id: null,
        created_at: "2026-11-01T08:00:00Z",
        updated_at: "2026-12-20T08:00:00Z",
        gate_admins: [],
        dependencies: [],
      },
    ];
    data.announcements = [
      {
        id: "announcement-residential-1",
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        title: "Water shutdown",
        body: "Water will be unavailable between 09:00 and 11:00 on 29 December.",
        audience: "all_residents",
        priority: "high",
        is_pinned: true,
        status: "published",
        published_at: "2026-12-27T09:00:00Z",
        expires_at: "2027-01-05T00:00:00Z",
        created_at: "2026-12-27T08:00:00Z",
        updated_at: "2026-12-27T09:00:00Z",
      },
      {
        id: "announcement-residential-2",
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        title: "Resident meeting draft",
        body: "Draft notice for the next residents meeting.",
        audience: "all_residents",
        priority: "normal",
        is_pinned: false,
        status: "draft",
        published_at: null,
        expires_at: null,
        created_at: "2026-12-26T08:00:00Z",
        updated_at: "2026-12-26T08:00:00Z",
      },
    ];
    addMaintenance(
      "maintenance-residential-1",
      flat,
      "Leaking kitchen tap",
      "plumbing",
    );
    data.placeGroups = [
      {
        id: "group-residential-1",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        name: "Harbour Court",
        description: "Residential building group",
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        places: [{ id: flat.id, name: flat.name }],
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    data.contractors = [
      {
        id: "contractor-1",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        contact_name: "Chris Contractor",
        company_name: "Harbour Works",
        email: "contractor@example.test",
        phone: null,
        purpose: "Plumbing repair",
        status: "active",
        requires_permit: true,
        permit_reference: "PER-001",
        permit_expires_at: "2027-01-31T00:00:00Z",
        access_from: "2026-12-28T08:00:00Z",
        access_to: "2027-01-31T18:00:00Z",
        notes: null,
        invited_at: "2026-12-27T08:00:00Z",
        revoked_at: null,
        created_at: "2026-12-27T08:00:00Z",
        updated_at: "2026-12-27T08:00:00Z",
      },
    ];
  }

  if (domain === "commercial") {
    const building = makePlace(
      domain,
      "place-commercial-building",
      "Harbour Tower",
      "building",
      null,
    );
    const office = makePlace(
      domain,
      "place-commercial-office-4b",
      "Suite 4B",
      "unit",
      building.id as string,
      "office",
    );
    const shop = makePlace(
      domain,
      "place-commercial-shop-2",
      "Retail Unit 2",
      "unit",
      building.id as string,
      "retail_unit",
    );
    data.places = [building, office, shop];
    const tenant = makeParty(
      "party-tenant-1",
      "Brightline Ltd",
      "tenant@example.test",
      "business",
    );
    const employeeParty = makeParty(
      "party-employee-1",
      "Sam Employee",
      "employee@example.test",
    );
    const shopTenant = makeParty(
      "party-tenant-2",
      "Corner Shop Ltd",
      "shop@example.test",
      "business",
    );
    data.relationships = [
      makeRelationship(
        "relationship-tenant-1",
        office,
        tenant,
        "tenant",
        "active",
        "2026-01-01T00:00:00Z",
        "2027-01-10T00:00:00Z",
      ),
      makeRelationship(
        "relationship-employee-1",
        office,
        employeeParty,
        "employee",
        "active",
      ),
      makeRelationship(
        "relationship-tenant-2",
        shop,
        shopTenant,
        "tenant",
        "active",
        "2026-01-01T00:00:00Z",
        "2027-06-30T00:00:00Z",
      ),
    ];
    data.invitations = [makeInvitation(office, "Brightline Ltd")];
    data.visitorRows = [makeVisitorRow(office, "Brightline Ltd")];
    data.gates = [
      {
        id: "gate-commercial-1",
        name: "Tower Reception",
        slug: "tower-reception",
        site_id: SITE_ID,
        is_default: true,
        admin_ids: [],
        dependency_id: null,
        created_at: "2026-11-01T08:00:00Z",
        updated_at: "2026-12-20T08:00:00Z",
        gate_admins: [],
        dependencies: [],
      },
    ];
    addMaintenance(
      "maintenance-commercial-1",
      office,
      "Cooling failure in Suite 4B",
      "hvac",
    );
    data.placeGroups = [
      {
        id: "group-commercial-1",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        name: "Harbour Tower",
        description: "Commercial building group",
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        places: [{ id: office.id, name: office.name }],
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    data.contractors = [
      {
        id: "contractor-commercial-1",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        contact_name: "Chris Contractor",
        company_name: "Harbour Facilities",
        email: "facilities@example.test",
        phone: null,
        purpose: "HVAC inspection",
        status: "active",
        requires_permit: true,
        permit_reference: "PER-002",
        permit_expires_at: "2027-01-31T00:00:00Z",
        access_from: "2026-12-28T08:00:00Z",
        access_to: "2027-01-31T18:00:00Z",
        notes: null,
        invited_at: "2026-12-27T08:00:00Z",
        revoked_at: null,
        created_at: "2026-12-27T08:00:00Z",
        updated_at: "2026-12-27T08:00:00Z",
      },
    ];
  }

  if (domain === "hospitality") {
    const hotel = makePlace(
      domain,
      "place-hospitality-building",
      "Harbour Hotel",
      "building",
      null,
      "hotel",
    );
    const room101 = makePlace(
      domain,
      "place-hospitality-room-101",
      "Harbour Suite 101",
      "room",
      hotel.id as string,
      "suite",
    );
    const room102 = makePlace(
      domain,
      "place-hospitality-room-102",
      "Harbour Double 102",
      "room",
      hotel.id as string,
      "room",
    );
    data.places = [hotel, room101, room102];
    const guest = makeParty(
      "party-guest-1",
      "Ada Guest",
      "guest@example.test",
    );
    const cleaner = makeParty(
      "party-cleaner-1",
      "Casey Cleaner",
      "cleaner@example.test",
    );
    data.relationships = [
      makeRelationship(
        "relationship-guest-1",
        room101,
        guest,
        "guest",
        "active",
      ),
      makeRelationship(
        "relationship-cleaner-1",
        hotel,
        cleaner,
        "employee",
        "active",
      ),
    ];
    data.invitations = [makeInvitation(room101, "Ada Guest")];
    data.visitorRows = [makeVisitorRow(room101, "Ada Guest")];
    data.gates = [
      {
        id: "gate-hospitality-1",
        name: "Hotel Entrance",
        slug: "hotel-entrance",
        site_id: SITE_ID,
        is_default: true,
        admin_ids: [],
        dependency_id: null,
        created_at: "2026-11-01T08:00:00Z",
        updated_at: "2026-12-20T08:00:00Z",
        gate_admins: [],
        dependencies: [],
      },
    ];
    data.placeGroups = [
      {
        id: "group-hospitality-suite",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        name: "Suites",
        description: "Guest suites",
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        places: [{ id: room101.id, name: room101.name }],
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "group-hospitality-double",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        name: "Doubles",
        description: "Standard doubles",
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        places: [{ id: room102.id, name: room102.name }],
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    const stay = {
      id: "stay-journey-1",
      site_id: SITE_ID,
      status: "checked_in",
      planned_check_in: "2026-12-27T15:00:00Z",
      planned_check_out: "2026-12-30T11:00:00Z",
      actual_check_in: "2026-12-27T15:10:00Z",
      actual_check_out: null,
      is_overstay: false,
      notes: "Synthetic guest stay",
      guests: [
        {
          id: "stay-guest-1",
          role: "primary",
          party: {
            id: "party-guest-1",
            display_name: "Ada Guest",
            email: "guest@example.test",
            is_active: true,
          },
        },
      ],
      room_assignments: [
        {
          id: "assignment-room-1",
          assigned_from: "2026-12-27T15:00:00Z",
          assigned_to: null,
          room: { id: room101.id, name: room101.name },
        },
      ],
    };
    const stayedRoom = {
      ...stay,
      id: "stay-journey-2",
      status: "reserved",
      planned_check_in: "2026-12-29T15:00:00Z",
      planned_check_out: "2027-01-02T11:00:00Z",
      actual_check_in: null,
      guest: null,
      guests: [
        {
          id: "stay-guest-2",
          role: "primary",
          party: {
            id: "party-guest-2",
            display_name: "Ada Future",
            email: "future@example.test",
            is_active: true,
          },
        },
      ],
      room_assignments: [
        {
          id: "assignment-room-2",
          assigned_from: "2026-12-29T15:00:00Z",
          assigned_to: null,
          room: { id: room102.id, name: room102.name },
        },
      ],
    };
    data.stays = [stay, stayedRoom];
    data.rooms = [
      {
        id: room101.id,
        name: room101.name,
        room_number: "101",
        room_type: "suite",
        place_group_id: "group-hospitality-suite",
        place_group_name: "Suites",
        floor: "1",
        capacity: 2,
        base_rate: "180.00",
        currency: "NGN",
        amenities: ["wifi", "air_conditioning"],
        status: "occupied",
        housekeeping_status: "clean",
        current_stay_id: stay.id,
        current_guest_name: "Ada Guest",
        next_arrival: null,
        next_guest_name: null,
        maintenance_open: 1,
        updated_at: NOW,
      },
      {
        id: room102.id,
        name: room102.name,
        room_number: "102",
        room_type: "double",
        place_group_id: "group-hospitality-double",
        place_group_name: "Doubles",
        floor: "1",
        capacity: 2,
        base_rate: "140.00",
        currency: "NGN",
        amenities: ["wifi"],
        status: "cleaning",
        housekeeping_status: "dirty",
        current_stay_id: null,
        current_guest_name: null,
        next_arrival: stayedRoom.planned_check_in,
        next_guest_name: "Ada Future",
        maintenance_open: 0,
        updated_at: NOW,
      },
    ];
    data.guestDetails = [
      {
        party_id: "party-guest-1",
        display_name: "Ada Guest",
        email: "guest@example.test",
        phone: "+2348010000102",
        is_active: true,
        stays_count: 1,
        stay_id: stay.id,
        stay_status: stay.status,
        planned_check_in: stay.planned_check_in,
        planned_check_out: stay.planned_check_out,
        actual_check_in: stay.actual_check_in,
        actual_check_out: null,
        stays: [stay],
      },
      {
        party_id: "party-guest-2",
        display_name: "Ada Future",
        email: "future@example.test",
        phone: null,
        is_active: true,
        stays_count: 1,
        stay_id: stayedRoom.id,
        stay_status: stayedRoom.status,
        planned_check_in: stayedRoom.planned_check_in,
        planned_check_out: stayedRoom.planned_check_out,
        actual_check_in: null,
        actual_check_out: null,
        stays: [stayedRoom],
      },
    ];
    data.housekeeping = [
      {
        id: "housekeeping-1",
        room_id: room102.id,
        room_name: room102.name,
        status: "dirty",
        priority: "high",
        assigned_to: null,
        notes: "Turn down before arrival",
        due_at: "2026-12-28T12:00:00Z",
        updated_at: NOW,
      },
      {
        id: "housekeeping-2",
        room_id: room101.id,
        room_name: room101.name,
        status: "clean",
        priority: "normal",
        assigned_to: null,
        notes: "Guest in house",
        due_at: null,
        updated_at: NOW,
      },
    ];
    data.serviceRequests = [
      {
        id: "service-request-1",
        hospitality_stay_id: stay.id,
        party_id: "party-guest-1",
        place_id: room101.id,
        request_text: "Extra towels",
        status: "requested",
        quote_description: null,
        quoted_amount: null,
        currency: "NGN",
        guest_name: "Ada Guest",
        place_name: room101.name,
        created_at: "2026-12-28T08:00:00Z",
      },
    ];
    data.folios = {
      [stay.id]: {
        id: "folio-1",
        stay_id: stay.id,
        guest_name: "Ada Guest",
        status: "open",
        currency: "NGN",
        total: "180.00",
        paid: "0.00",
        balance: "180.00",
        lines: [
          {
            id: "folio-line-1",
            description: "Room night",
            category: "room",
            amount: "180.00",
            currency: "NGN",
            created_at: "2026-12-27T15:00:00Z",
          },
        ],
      },
    };
    addMaintenance(
      "maintenance-hospitality-1",
      room101,
      "Loose shower fitting",
      "guest_defect",
    );
    data.contractors = [
      {
        id: "contractor-hospitality-1",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        contact_name: "Chris Contractor",
        company_name: "Harbour Hotel Services",
        email: "hotel.services@example.test",
        phone: null,
        purpose: "Room maintenance",
        status: "active",
        requires_permit: false,
        permit_reference: null,
        permit_expires_at: null,
        access_from: "2026-12-28T08:00:00Z",
        access_to: "2027-01-15T18:00:00Z",
        notes: null,
        invited_at: "2026-12-27T08:00:00Z",
        revoked_at: null,
        created_at: "2026-12-27T08:00:00Z",
        updated_at: "2026-12-27T08:00:00Z",
      },
    ];
  }

  if (domain === "mixed_use") {
    const building = makePlace(
      domain,
      "place-mixed-building",
      "Harbour Court",
      "building",
      null,
    );
    const unit = makePlace(
      domain,
      "place-mixed-unit-2b",
      "Flat 2B",
      "unit",
      building.id as string,
      "apartment",
    );
    const office = makePlace(
      domain,
      "place-mixed-office-4b",
      "Suite 4B",
      "space",
      building.id as string,
      "office",
    );
    const room = makePlace(
      domain,
      "place-mixed-room-101",
      "Room 101",
      "room",
      building.id as string,
      "room",
    );
    data.places = [building, unit, office, room];
    const resident = makeParty(
      "party-mixed-1",
      "Ada Resident",
      "ada.mixed@example.test",
    );
    const tenant = makeParty(
      "party-mixed-2",
      "Brightline Ltd",
      "tenant.mixed@example.test",
      "business",
    );
    data.relationships = [
      makeRelationship("relationship-mixed-1", unit, resident, "member", "active"),
      makeRelationship("relationship-mixed-2", office, tenant, "tenant", "active"),
    ];
    data.invitations = [makeInvitation(unit, "Ada Resident")];
    data.visitorRows = [makeVisitorRow(unit, "Ada Resident")];
    data.gates = [
      {
        id: "gate-mixed-1",
        name: "Estate Gate",
        slug: "estate-gate",
        site_id: SITE_ID,
        is_default: true,
        admin_ids: [],
        dependency_id: null,
        created_at: "2026-11-01T08:00:00Z",
        updated_at: "2026-12-20T08:00:00Z",
        gate_admins: [],
        dependencies: [],
      },
    ];
    data.facilities = [
      {
        id: "facility-1",
        organization_id: ORGANIZATION_ID,
        place_id: SITE_ID,
        name: "Residents lounge",
        facility_type: "amenity",
        description: "Shared by residential and commercial tenants.",
        capacity: 40,
        is_active: true,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "facility-2",
        organization_id: ORGANIZATION_ID,
        place_id: SITE_ID,
        name: "Parking deck",
        facility_type: "parking",
        description: "Shared parking for all domains.",
        capacity: 24,
        is_active: true,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    data.allocations = [
      {
        id: "allocation-1",
        organization_id: ORGANIZATION_ID,
        place_id: SITE_ID,
        title: "Shared security",
        description: "Joint security service",
        period_start: "2026-10-01",
        period_end: "2026-12-31",
        total_amount: "100000.00",
        currency: "NGN",
        status: "draft",
        shares: [
          {
            id: "share-1",
            organization_id: ORGANIZATION_ID,
            allocation_id: "allocation-1",
            target_place_id: null,
            use_case: "residential",
            label: "Residential",
            percentage: "50.00",
            amount: "50000.00",
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
          {
            id: "share-2",
            organization_id: ORGANIZATION_ID,
            allocation_id: "allocation-1",
            target_place_id: null,
            use_case: "commercial",
            label: "Commercial",
            percentage: "50.00",
            amount: "50000.00",
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          },
        ],
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    addMaintenance(
      "maintenance-mixed-1",
      building,
      "Shared pump inspection",
      "shared_infrastructure",
    );
    data.placeGroups = [
      {
        id: "group-mixed-1",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        name: "Harbour Court",
        description: "Mixed-use building group",
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        places: [{ id: unit.id, name: unit.name }],
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ];
    data.contractors = [
      {
        id: "contractor-mixed-1",
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        contact_name: "Chris Contractor",
        company_name: "Harbour Works",
        email: "contractor.mixed@example.test",
        phone: null,
        purpose: "Pump inspection",
        status: "active",
        requires_permit: true,
        permit_reference: "PER-003",
        permit_expires_at: "2027-01-31T00:00:00Z",
        access_from: "2026-12-28T08:00:00Z",
        access_to: "2027-01-31T18:00:00Z",
        notes: null,
        invited_at: "2026-12-27T08:00:00Z",
        revoked_at: null,
        created_at: "2026-12-27T08:00:00Z",
        updated_at: "2026-12-27T08:00:00Z",
      },
    ];
  }

  return data;
}

function chargesFor(data: DomainJourneyData) {
  const place = data.places[data.places.length - 2] ?? data.places[0];
  const relationship = data.relationships[0];
  if (!place || !relationship) return { charges: [], assignments: [] };
  const party = record(relationship.party);
  const { definition, assignment } = makeCharge(
    data.domain,
    place,
    party,
  );
  return { charges: [definition], assignments: [assignment] };
}

function makeJourneyData(domain: DomainUseCase) {
  const data = buildDomainData(domain);
  const charges = chargesFor(data);
  const lease =
    domain === "hospitality"
      ? null
      : makeLease(
          domain,
          `lease-${domain}-1`,
          data.places[data.places.length - 2] ?? data.places[0],
          record(data.relationships[0]?.party),
        );
  return { data, ...charges, leases: lease ? [lease] : [] };
}

export function createDomainJourney(domain: DomainUseCase): DomainJourney {
  const { data, charges, assignments, leases } = makeJourneyData(domain);
  const campus = record(data.sites[0]);
  const canonical: FixtureOptions = {
    role: "admin",
    useCase: domain,
    sites: data.sites,
    places: data.places,
    leases,
    charges,
    assignments,
    invitations: data.invitations,
    gates: data.gates,
    employees: data.employees,
    selectedSite: { id: SITE_ID, name: String(campus.name) },
    siteAdminIds: [SITE_ID],
  };
  return {
    domain,
    canonical,
    session: {
      useCase: domain,
      selectedSite: { id: SITE_ID, name: String(campus.name) },
    },
    data,
  };
}

export async function installDomainJourneyApi(
  page: Page,
  data: DomainJourneyData,
) {
  const state = {
    ...data,
    mutations: [] as string[],
    relationships: data.relationships.map((item) => ({ ...item })),
    announcements: data.announcements.map((item) => ({ ...item })),
    maintenance: data.maintenance.map((item) => ({ ...item })),
    rooms: data.rooms.map((item) => ({ ...item })),
    stays: data.stays.map((item) => ({ ...item })),
    guestDetails: data.guestDetails.map((item) => ({ ...item })),
    housekeeping: data.housekeeping.map((item) => ({ ...item })),
    serviceRequests: data.serviceRequests.map((item) => ({ ...item })),
    folios: Object.fromEntries(
      Object.entries(data.folios).map(([key, value]) => [key, { ...value }]),
    ),
    facilities: data.facilities.map((item) => ({ ...item })),
    allocations: data.allocations.map((item) => ({ ...item })),
    placeGroups: data.placeGroups.map((item) => ({ ...item })),
    contractors: data.contractors.map((item) => ({ ...item })),
  };
  const bookings =
    data.domain === "hospitality"
      ? [
          {
            id: "booking-journey-1",
            site_id: SITE_ID,
            place_id: "place-hospitality-room-102",
            kind: "booking",
            domain: "hospitality",
            host_party_id: null,
            requester_name: "Ada Guest",
            requester_email: "guest@example.test",
            requester_phone: "+2348010000102",
            status: "confirmed",
            hospitality_stay_status: "reserved",
            source: "phone",
            check_in_at: "2027-01-02T15:00:00Z",
            check_out_at: "2027-01-04T11:00:00Z",
            guest_count: 2,
            purpose: "Weekend stay",
            decline_reason: null,
            approved_at: "2026-12-28T08:00:00Z",
            approved_by: "site_admin",
            outcome: {},
            reference: "BK-2048",
            currency: "NGN",
            total: "360.00",
            payment_status: "partial",
            created_at: "2026-12-27T10:00:00Z",
            financials: {
              currency: "NGN",
              accommodation: "360.00",
              additional: "0.00",
              total: "360.00",
              paid: "100.00",
              balance: "260.00",
              priced: true,
              billed: false,
            },
          },
          {
            id: "reservation-journey-1",
            site_id: SITE_ID,
            place_id: null,
            kind: "reservation",
            domain: "hospitality",
            host_party_id: null,
            requester_name: "Ada Future",
            requester_email: "future@example.test",
            requester_phone: null,
            status: "confirmed",
            hospitality_stay_status: null,
            source: "public",
            check_in_at: "2026-12-29T15:00:00Z",
            check_out_at: "2027-01-02T11:00:00Z",
            guest_count: 2,
            purpose: "New year stay",
            decline_reason: null,
            approved_at: "2026-12-28T08:00:00Z",
            approved_by: "site_admin",
            outcome: {},
            reference: "RS-1048",
            currency: "NGN",
            total: "180.00",
            payment_status: "paid",
            created_at: "2026-12-26T10:00:00Z",
            financials: {
              currency: "NGN",
              accommodation: "180.00",
              additional: "0.00",
              total: "180.00",
              paid: "180.00",
              balance: "0.00",
              priced: true,
              billed: true,
            },
          },
        ]
      : [];
  const bookingDetail = (booking: Json) => ({
    ...booking,
    activities: [
      {
        id: `activity-${booking.id}`,
        event_type: "created",
        message: "Booking recorded by the Site team.",
        data: {},
        occurred_at: NOW,
      },
    ],
    items: [],
    reservations:
      booking.kind === "reservation"
        ? [
            {
              id: "reservation-hold-1",
              site_id: SITE_ID,
              booking_id: booking.id,
              guest_name: booking.requester_name,
              booking_reference: booking.reference,
              booking_item_id: null,
              place_id: "place-hospitality-room-102",
              place_type: null,
              start_at: booking.check_in_at,
              end_at: booking.check_out_at,
              status: "held",
              expires_at: null,
              notes: null,
              is_holding: true,
            },
          ]
        : [],
    hospitality_stay_id: booking.kind === "booking" ? "stay-journey-2" : null,
  });

  await page.route(`${vmsConfig.apiOrigin}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = request.method();
    if (method === "OPTIONS") {
      await route.fallback();
      return;
    }
    let payload: Json = {};
    if (method !== "GET" && method !== "HEAD") {
      try {
        payload = record(request.postDataJSON());
      } catch {
        payload = {};
      }
    }

    const nextPage = (items: Json[]) => listResponse(route, url, items);

    // Shared FacetPicker option feeds.
    const facetMatch = path.match(/^\/facets\/(parties|places)$/);
    if (facetMatch && method === "GET") {
      let filters: Json = {};
      try {
        filters = record(JSON.parse(url.searchParams.get("filters") || "{}"));
      } catch {
        filters = {};
      }
      const search = (url.searchParams.get("search") || "").trim().toLowerCase();
      const ids = url.searchParams.getAll("ids");
      const facet = facetMatch[1];
      const seen = new Set<string>();
      const items = facet === "parties"
        ? state.relationships
            .map((relationship) => record(relationship.party))
            .filter((party) => {
              if (!party.id || seen.has(String(party.id))) return false;
              seen.add(String(party.id));
              const placeId = typeof filters.place_id === "string"
                ? filters.place_id
                : null;
              const linked = !placeId || state.relationships.some(
                (relationship) =>
                  relationship.party_id === party.id &&
                  relationship.place_id === placeId,
              );
              const active = filters.is_active === undefined ||
                Boolean(party.is_active) === Boolean(filters.is_active);
              const matchesSearch = !search ||
                String(party.display_name || "").toLowerCase().includes(search) ||
                String(party.email || "").toLowerCase().includes(search);
              const matchesIds = !ids.length || ids.includes(String(party.id));
              return linked && active && matchesSearch && matchesIds;
            })
            .map((party) => ({
              value: String(party.id),
              label: String(party.display_name || party.email || party.id),
              description: party.email ? String(party.email) : null,
              disabled: false,
              meta: {
                kind: party.kind === "business" || party.kind === "organization"
                  ? "organization"
                  : "person",
                user_linked: Boolean(party.user_id),
              },
            }))
        : state.places
            .filter((place) => {
              const kind = typeof filters.kind === "string" ? filters.kind : null;
              const active = filters.is_active === undefined ||
                Boolean(place.is_active) === Boolean(filters.is_active);
              const matchesSearch = !search ||
                String(place.name || "").toLowerCase().includes(search);
              const matchesIds = !ids.length || ids.includes(String(place.id));
              return (!kind || place.kind === kind) &&
                active && matchesSearch && matchesIds;
            })
            .map((place) => ({
              value: String(place.id),
              label: String(place.name || place.id),
              description: place.address ? String(place.address) : null,
              disabled: false,
              meta: {
                kind: String(place.kind || "unit"),
                slug: String(place.slug || ""),
                parent_id: place.parent_id ? String(place.parent_id) : null,
              },
            }));
      const origin = route.request().headers().origin;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: {
          ...(origin ? { "access-control-allow-origin": origin } : {}),
          "access-control-allow-credentials": "true",
        },
        body: JSON.stringify({
          facet,
          contract_version: "vmscore.facets/v1",
          items,
          has_more: false,
          next_cursor: null,
          revision: "journey-1",
        }),
      });
      return;
    }

    // Relationships and place-scoped membership.
    const sitePeopleMatch = path.match(/^\/admin\/sites\/([^/]+)\/people$/);
    if (sitePeopleMatch && method === "GET") {
      return fulfill(route, {
        site: state.sites[0],
        effective_use_case: data.domain,
        people: state.relationships.map((relationship) => ({
          assignment_id: relationship.id,
          party: relationship.party,
          role: relationship.role,
          is_super_admin: false,
          status: relationship.status,
          source: "occupancy",
          place: relationship.place,
        })),
      });
    }
    if (path === "/admin/place-relationships" && method === "GET") {
      const placeId = url.searchParams.get("place_id");
      const status = url.searchParams.get("status");
      const role = url.searchParams.get("role");
      const items = state.relationships.filter(
        (item) =>
          (!placeId || item.place_id === placeId) &&
          (!status || item.status === status) &&
          (!role || item.role === role),
      );
      return nextPage(items);
    }
    if (path === "/admin/place-relationships" && method === "POST") {
      state.mutations.push("place.relationship.create");
      const place =
        state.places.find((item) => item.id === payload.place_id) ??
        state.places[0];
      const party =
        state.relationships.find((item) => item.party_id === payload.party_id)
          ?.party ??
        makeParty(
          String(payload.party_id || "party-created"),
          "Synthetic Party",
          "party@example.test",
        );
      const created = makeRelationship(
        `relationship-journey-${state.relationships.length + 1}`,
        place,
        record(party),
        String(payload.role || "resident"),
        String(payload.status || "active"),
        String(payload.effective_from || NOW),
        payload.effective_to ? String(payload.effective_to) : null,
      );
      state.relationships.push(created);
      return fulfill(route, created);
    }
    const relationshipMatch = path.match(
      /^\/admin\/place-relationships\/([^/]+)$/,
    );
    if (relationshipMatch && method === "GET") {
      return fulfill(
        route,
        state.relationships.find((item) => item.id === relationshipMatch[1]) ??
          null,
      );
    }
    if (relationshipMatch && method === "PATCH") {
      state.mutations.push("place.relationship.update");
      const item = state.relationships.find(
        (entry) => entry.id === relationshipMatch[1],
      );
      if (item) {
        Object.assign(item, payload, {
          status: payload.status ?? item.status,
          updated_at: NOW,
        });
      }
      return fulfill(route, item ?? null);
    }

    // Maintenance.
    if (path === "/admin/maintenance" && method === "GET") {
      const domain = url.searchParams.get("domain");
      const status = url.searchParams.get("status");
      const priority = url.searchParams.get("priority");
      const category = url.searchParams.get("category");
      const placeId = url.searchParams.get("place_id");
      const search = url.searchParams.get("search");
      const items = state.maintenance.filter(
        (item) =>
          (!domain || item.domain === domain) &&
          (!status || item.status === status) &&
          (!priority || item.priority === priority) &&
          (!category || item.category === category) &&
          (!placeId || record(item.place).id === placeId) &&
          searchMatches(item, search),
      );
      return nextPage(items);
    }
    if (path === "/admin/maintenance" && method === "POST") {
      state.mutations.push("maintenance.create");
      const place =
        state.places.find((item) => item.id === payload.place_id) ??
        state.places[0];
      const created = makeMaintenance(
        state.domain,
        `maintenance-journey-${state.maintenance.length + 1}`,
        place,
        String(payload.title || "New maintenance request"),
        String(payload.category || "electrical"),
        "open",
        String(payload.priority || "normal"),
      );
      created.description = String(payload.description || created.description);
      created.site_id = String(payload.site_id || SITE_ID);
      created.requires_access_authorization = Boolean(
        payload.requires_access_authorization,
      );
      created.affects_room_availability = Boolean(
        payload.affects_room_availability,
      );
      created.expense_allocation_required = Boolean(
        payload.expense_allocation_required,
      );
      state.maintenance.unshift(created);
      return fulfill(route, created);
    }
    const maintenanceMatch = path.match(/^\/admin\/maintenance\/([^/]+)$/);
    if (maintenanceMatch && method === "GET") {
      return fulfill(
        route,
        state.maintenance.find((item) => item.id === maintenanceMatch[1]) ??
          null,
      );
    }
    if (maintenanceMatch && method === "PATCH") {
      state.mutations.push("maintenance.update");
      const item = state.maintenance.find(
        (entry) => entry.id === maintenanceMatch[1],
      );
      if (item) {
        Object.assign(item, payload, {
          updated_at: NOW,
          assigned_to_employee:
            payload.assigned_to_employee_id === null
              ? null
              : item.assigned_to_employee,
        });
        if (payload.status === "resolved" || payload.status === "closed") {
          item.resolved_at = NOW;
        }
      }
      return fulfill(route, item ?? null);
    }

    // Residential announcements.
    if (path === "/admin/residential/announcements" && method === "GET") {
      const search = url.searchParams.get("search");
      const status = url.searchParams.get("status");
      return nextPage(
        state.announcements.filter(
          (item) =>
            searchMatches(item, search) && (!status || item.status === status),
        ),
      );
    }
    if (path === "/admin/residential/announcements" && method === "POST") {
      state.mutations.push("residential.announcement.create");
      const created = {
        id: `announcement-journey-${state.announcements.length + 1}`,
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        title: String(payload.title || "New announcement"),
        body: String(payload.body || ""),
        audience: String(payload.audience || "all_residents"),
        priority: String(payload.priority || "normal"),
        is_pinned: Boolean(payload.is_pinned),
        status: "draft",
        published_at: null,
        expires_at: payload.expires_at ? String(payload.expires_at) : null,
        created_at: NOW,
        updated_at: NOW,
      };
      state.announcements.unshift(created);
      return fulfill(route, created);
    }
    const announcementMatch = path.match(
      /^\/admin\/residential\/announcements\/([^/]+)$/,
    );
    if (announcementMatch && method === "PATCH") {
      state.mutations.push("residential.announcement.update");
      const item = state.announcements.find(
        (entry) => entry.id === announcementMatch[1],
      );
      if (item) {
        Object.assign(item, payload, { updated_at: NOW });
        if (payload.status === "published") item.published_at = NOW;
      }
      return fulfill(route, item ?? null);
    }

    // Place groups, contractors, visitor register and invitations.
    if (path === "/admin/place-groups" && method === "GET") {
      return fulfill(route, state.placeGroups);
    }
    if (path === "/admin/place-groups" && method === "POST") {
      state.mutations.push("place_group.create");
      const created = {
        id: `group-journey-${state.placeGroups.length + 1}`,
        organization_id: ORGANIZATION_ID,
        site_id: String(payload.site_id || SITE_ID),
        name: String(payload.name || "New group"),
        description: payload.description
          ? String(payload.description)
          : null,
        created_by_site_admin_id: `site-admin-${SITE_ID}`,
        places: state.places.filter((place) =>
          Array.isArray(payload.place_ids) &&
          (payload.place_ids as unknown[]).includes(place.id),
        ),
        created_at: NOW,
        updated_at: NOW,
      };
      state.placeGroups.push(created);
      return fulfill(route, created);
    }
    const groupMatch = path.match(/^\/admin\/place-groups\/([^/]+)$/);
    if (groupMatch && method === "PATCH") {
      state.mutations.push("place_group.update");
      const item = state.placeGroups.find((entry) => entry.id === groupMatch[1]);
      if (item) Object.assign(item, payload, { updated_at: NOW });
      return fulfill(route, item ?? null);
    }
    if (path === "/admin/place-groups" && method === "GET") {
      return fulfill(route, state.placeGroups);
    }
    if (path === "/admin/contractors" && method === "GET") {
      const search = url.searchParams.get("search");
      const status = url.searchParams.get("status");
      return nextPage(
        state.contractors.filter(
          (item) =>
            searchMatches(item, search) && (!status || item.status === status),
        ),
      );
    }
    if (path === "/admin/contractors" && method === "POST") {
      state.mutations.push("contractor.create");
      const created = {
        id: `contractor-journey-${state.contractors.length + 1}`,
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        contact_name: String(payload.contact_name || "New contractor"),
        company_name: payload.company_name ? String(payload.company_name) : null,
        email: String(payload.email || ""),
        phone: payload.phone ? String(payload.phone) : null,
        purpose: payload.purpose ? String(payload.purpose) : null,
        status: "invited",
        requires_permit: Boolean(payload.requires_permit),
        permit_reference: null,
        permit_expires_at: payload.permit_expires_at
          ? String(payload.permit_expires_at)
          : null,
        access_from: String(payload.access_from || NOW),
        access_to: String(payload.access_to || NOW),
        notes: payload.notes ? String(payload.notes) : null,
        invited_at: NOW,
        revoked_at: null,
        created_at: NOW,
        updated_at: NOW,
      };
      state.contractors.unshift(created);
      return fulfill(route, created);
    }
    const contractorMatch = path.match(/^\/admin\/contractors\/([^/]+)$/);
    if (contractorMatch && method === "PATCH") {
      state.mutations.push("contractor.update");
      const item = state.contractors.find(
        (entry) => entry.id === contractorMatch[1],
      );
      if (item) Object.assign(item, payload, { updated_at: NOW });
      return fulfill(route, item ?? null);
    }
    const contractorRevokeMatch = path.match(
      /^\/admin\/contractors\/([^/]+)\/revoke$/,
    );
    if (contractorRevokeMatch && method === "POST") {
      state.mutations.push("contractor.revoke");
      const item = state.contractors.find(
        (entry) => entry.id === contractorRevokeMatch[1],
      );
      if (item) {
        item.status = "revoked";
        item.revoked_at = NOW;
      }
      return fulfill(route, item ?? null);
    }
    if (path === "/admin/visit-authorizations" && method === "GET") {
      const status = url.searchParams.get("status");
      const search = url.searchParams.get("search");
      const items = state.invitations.filter((invitation) => {
        const matchesStatus =
          !status ||
          status === "all" ||
          invitation.status === status;
        const guestMatches = Array.isArray(invitation.guests)
          ? (invitation.guests as Json[]).some((guest) =>
              searchMatches(guest, search),
            )
          : false;
        return (
          matchesStatus &&
          searchMatches(invitation, search) ||
          (matchesStatus && guestMatches)
        );
      });
      return nextPage(items);
    }
    if (
      path === "/admin/visit-authorizations/visitor-register" &&
      method === "GET"
    ) {
      const search = url.searchParams.get("search");
      const status = url.searchParams.get("status");
      return nextPage(
        state.visitorRows.filter(
          (item) =>
            searchMatches(item, search) && (!status || item.status === status),
        ),
      );
    }
    const invitationSessionsMatch = path.match(
      /^\/admin\/visit-authorizations\/([^/]+)\/(sessions|checkpoint-events)$/,
    );
    if (invitationSessionsMatch && method === "GET") {
      return nextPage([]);
    }
    const invitationDetailMatch = path.match(
      /^\/admin\/visit-authorizations\/([^/]+)$/,
    );
    if (invitationDetailMatch && method === "GET") {
      const invitation =
        state.invitations.find((item) => item.id === invitationDetailMatch[1]) ??
        state.invitations[0];
      return fulfill(route, invitation ?? null);
    }

    // Shared access history.
    if (path === "/admin/access-events" && method === "GET") {
      return nextPage([]);
    }
    if (path === "/admin/access-events/presence" && method === "GET") {
      return fulfill(route, { total: 0, entries: [] });
    }
    const accessEventMatch = path.match(/^\/admin\/access-events\/([^/]+)$/);
    if (accessEventMatch && method === "GET") {
      return fulfill(route, null, 404);
    }

    // Documents.
    const folderMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/documents\/folders$/,
    );
    if (folderMatch && method === "GET") return fulfill(route, []);
    if (folderMatch && method === "POST") {
      state.mutations.push("document.folder.create");
      return fulfill(route, {
        id: "folder-journey-1",
        name: String(payload.name || "New folder"),
        parent_folder_id: null,
      });
    }
    const siteDocumentsMatch = path.match(
      /^\/admin\/sites\/([^/]+)\/documents$/,
    );
    if (siteDocumentsMatch && method === "GET") return nextPage([]);
    if (
      /^\/admin\/sites\/[^/]+\/documents\/(fast-upload|bulk|bulk-delete)$/.test(
        path,
      )
    ) {
      if (method === "POST" || method === "PATCH") {
        return fulfill(route, { succeeded: 0, failed: 0, items: [] });
      }
    }

    // Community forum.
    const forumContextMatch = path.match(/^\/sites\/([^/]+)\/forum\/context$/);
    if (forumContextMatch && method === "GET") {
      const categories = [
        {
          id: "forum-category-1",
          name: "General",
          description: "Community conversations",
          topic_count: 1,
        },
      ];
      return fulfill(route, {
        site_id: forumContextMatch[1],
        site_name: state.sites[0]?.name || "Harbour Court",
        user_id: "admin-e2e",
        is_admin: true,
        can_manage_categories: true,
        can_moderate_topics: true,
        can_delete_topics: true,
        can_moderate_posts: true,
        can_review_reports: true,
        categories,
      });
    }
    const forumTopicsMatch = path.match(/^\/sites\/([^/]+)\/forum\/topics$/);
    if (forumTopicsMatch && method === "GET") {
      const topic = {
        id: "forum-topic-1",
        category_id: "forum-category-1",
        category_name: "General",
        title: "Courtyard planting plan",
        author_id: "party-forum-1",
        author_name: "Alex Morgan",
        is_pinned: false,
        is_locked: false,
        posts_count: 1,
        created_at: "2026-12-10T09:00:00Z",
        last_post_at: "2026-12-10T09:00:00Z",
      };
      return fulfill(route, {
        items: [topic],
        total: 1,
        page: 1,
        page_size: 20,
      });
    }
    const forumThreadMatch = path.match(
      /^\/sites\/([^/]+)\/forum\/topics\/([^/]+)\/posts$/,
    );
    if (forumThreadMatch && method === "GET") {
      const topic = {
        id: forumThreadMatch[2],
        category_id: "forum-category-1",
        category_name: "General",
        title: "Courtyard planting plan",
        author_id: "party-forum-1",
        author_name: "Alex Morgan",
        is_pinned: false,
        is_locked: false,
        posts_count: 1,
        created_at: "2026-12-10T09:00:00Z",
        last_post_at: "2026-12-10T09:00:00Z",
      };
      return fulfill(route, {
        topic,
        items: [
          {
            id: "forum-post-1",
            author_id: "party-forum-1",
            author_name: "Alex Morgan",
            content: "Let us add more seating around the courtyard.",
            is_deleted: false,
            posted_by_admin: false,
            created_at: "2026-12-10T09:00:00Z",
            edited_at: null,
          },
        ],
        total: 1,
        page: 1,
        page_size: 20,
      });
    }
    if (
      forumContextMatch ||
      forumTopicsMatch ||
      forumThreadMatch
    ) {
      return fulfill(route, null, 404);
    }

    // Mixed-use facilities and allocations.
    const facilitiesMatch = path.match(
      /^\/admin\/places\/([^/]+)\/shared-facilities$/,
    );
    if (facilitiesMatch && method === "GET") {
      const search = url.searchParams.get("search");
      const active = url.searchParams.get("active");
      return nextPage(
        state.facilities.filter(
          (item) =>
            searchMatches(item, search) &&
            (active === null || String(item.is_active) === active),
        ),
      );
    }
    if (facilitiesMatch && method === "POST") {
      state.mutations.push("mixed_use.facility.create");
      const created = {
        id: `facility-journey-${state.facilities.length + 1}`,
        organization_id: ORGANIZATION_ID,
        place_id: facilitiesMatch[1],
        name: String(payload.name || "New facility"),
        facility_type: String(payload.facility_type || "amenity"),
        description: payload.description ? String(payload.description) : null,
        capacity: payload.capacity ?? null,
        is_active: true,
        created_at: NOW,
        updated_at: NOW,
      };
      state.facilities.push(created);
      return fulfill(route, created);
    }
    const facilityMatch = path.match(
      /^\/admin\/places\/([^/]+)\/shared-facilities\/([^/]+)$/,
    );
    if (facilityMatch && method === "PATCH") {
      state.mutations.push("mixed_use.facility.update");
      const item = state.facilities.find(
        (entry) => entry.id === facilityMatch[2],
      );
      if (item) Object.assign(item, payload, { updated_at: NOW });
      return fulfill(route, item ?? null);
    }
    const allocationsMatch = path.match(
      /^\/admin\/places\/([^/]+)\/expense-allocations$/,
    );
    if (allocationsMatch && method === "GET") {
      const search = url.searchParams.get("search");
      const status = url.searchParams.get("status");
      return nextPage(
        state.allocations.filter(
          (item) =>
            searchMatches(item, search) && (!status || item.status === status),
        ),
      );
    }
    if (allocationsMatch && method === "POST") {
      state.mutations.push("mixed_use.allocation.create");
      const total = String(payload.total_amount || "0.00");
      const shares = Array.isArray(payload.shares)
        ? (payload.shares as Array<Json>).map((share, index) => {
            const percentage = Number(share.percentage || 0);
            const amount = ((Number(total) * percentage) / 100).toFixed(2);
            return {
              id: `share-journey-${index + 1}`,
              organization_id: ORGANIZATION_ID,
              allocation_id: `allocation-journey-${state.allocations.length + 1}`,
              target_place_id: share.target_place_id || null,
              use_case: String(share.use_case || "shared"),
              label: String(share.label || "Share"),
              percentage: percentage.toFixed(2),
              amount,
              created_at: NOW,
              updated_at: NOW,
            };
          })
        : [];
      const created = {
        id: `allocation-journey-${state.allocations.length + 1}`,
        organization_id: ORGANIZATION_ID,
        place_id: allocationsMatch[1],
        title: String(payload.title || "New allocation"),
        description: payload.description ? String(payload.description) : null,
        period_start: String(payload.period_start || "2026-12-01"),
        period_end: String(payload.period_end || "2027-02-28"),
        total_amount: total,
        currency: String(payload.currency || "NGN"),
        status: "draft",
        shares,
        created_at: NOW,
        updated_at: NOW,
      };
      state.allocations.unshift(created);
      return fulfill(route, created);
    }
    const approveAllocationMatch = path.match(
      /^\/admin\/places\/([^/]+)\/expense-allocations\/([^/]+)\/approve$/,
    );
    if (approveAllocationMatch && method === "POST") {
      state.mutations.push("mixed_use.allocation.approve");
      const item = state.allocations.find(
        (entry) => entry.id === approveAllocationMatch[2],
      );
      if (item) {
        item.status = "approved";
        item.updated_at = NOW;
      }
      return fulfill(route, item ?? null);
    }
    const archiveAllocationMatch = path.match(
      /^\/admin\/places\/([^/]+)\/expense-allocations\/([^/]+)\/archive$/,
    );
    if (archiveAllocationMatch && method === "POST") {
      state.mutations.push("mixed_use.allocation.archive");
      const item = state.allocations.find(
        (entry) => entry.id === archiveAllocationMatch[2],
      );
      if (item) {
        item.status = "archived";
        item.updated_at = NOW;
      }
      return fulfill(route, item ?? null);
    }

    // Hospitality bookings and reservations.
    if (path === "/admin/bookings" && method === "GET") {
      const kind = url.searchParams.get("kind");
      const status = url.searchParams.get("status");
      const search = url.searchParams.get("search");
      return nextPage(
        bookings.filter(
          (booking) =>
            (!kind || booking.kind === kind) &&
            (!status || booking.status === status) &&
            searchMatches(booking, search),
        ),
      );
    }
    const bookingPaymentsMatch = path.match(
      /^\/admin\/bookings\/([^/]+)\/(payments|folio)$/,
    );
    if (bookingPaymentsMatch && method === "GET") {
      return fulfill(
        route,
        bookingPaymentsMatch[2] === "payments" ? [] : null,
      );
    }
    const bookingDetailMatch = path.match(/^\/admin\/bookings\/([^/]+)$/);
    if (bookingDetailMatch && method === "GET") {
      const booking = bookings.find(
        (item) => item.id === bookingDetailMatch[1],
      );
      return fulfill(route, booking ? bookingDetail(booking) : null);
    }
    if (bookingDetailMatch && method === "PATCH") {
      state.mutations.push("booking.update");
      const booking = bookings.find(
        (item) => item.id === bookingDetailMatch[1],
      );
      if (booking) Object.assign(booking, payload);
      return fulfill(route, booking ?? null);
    }
    const bookingActionMatch = path.match(
      /^\/admin\/bookings\/([^/]+)\/(approve|decline|cancel|convert)$/,
    );
    if (bookingActionMatch && method === "POST") {
      state.mutations.push(`booking.${bookingActionMatch[2]}`);
      const booking = bookings.find(
        (item) => item.id === bookingActionMatch[1],
      );
      if (booking) {
        if (bookingActionMatch[2] === "cancel") booking.status = "cancelled";
        if (bookingActionMatch[2] === "decline") booking.status = "declined";
        if (bookingActionMatch[2] === "approve") booking.status = "confirmed";
        if (bookingActionMatch[2] === "convert") booking.kind = "booking";
      }
      return fulfill(route, booking ?? null);
    }

    // Hospitality rooms, housekeeping, guests, stays, folios and calendar.
    if (path === "/admin/hospitality/daily-flow" && method === "GET") {
      return fulfill(route, {
        site_id: SITE_ID,
        local_date: "2026-12-28",
        arrivals: 1,
        departures: 0,
      });
    }
    if (path === "/admin/hospitality/amenities" && method === "GET") {
      return fulfill(route, [
        {
          code: "wifi",
          label: "Wi-Fi",
          group: "connectivity",
          group_label: "Connectivity",
        },
        {
          code: "air_conditioning",
          label: "Air conditioning",
          group: "comfort",
          group_label: "Comfort",
        },
      ]);
    }
    if (path === "/admin/hospitality/public-page" && method === "GET") {
      return fulfill(route, {
        site_id: SITE_ID,
        description: "Book a room at Harbour Hotel.",
        contact_email: "stay@example.test",
        contact_phone: "+2348010000102",
        contact_address: ADDRESS,
        primary_color: "#155e75",
        secondary_color: "#e2e8f0",
        sections: ["rooms", "contact"],
        is_published: true,
        logo_url: null,
      });
    }
    if (path === "/admin/hospitality/public-page" && method === "PUT") {
      state.mutations.push("hospitality.public_page.update");
      return fulfill(route, {
        site_id: SITE_ID,
        ...payload,
      });
    }
    if (path === "/admin/hospitality/rooms" && method === "GET") {
      const search = url.searchParams.get("search");
      const status = url.searchParams.get("status");
      return fulfill(
        route,
        state.rooms.filter(
          (item) =>
            searchMatches(item, search) && (!status || item.status === status),
        ),
      );
    }
    if (path === "/admin/hospitality/rooms" && method === "POST") {
      state.mutations.push("hospitality.room.create");
      const created = {
        id: `room-journey-${state.rooms.length + 1}`,
        name: String(payload.name || "New room"),
        room_number: String(payload.room_number || "000"),
        room_type: String(payload.room_type || "standard"),
        place_group_id: payload.place_group_id || null,
        place_group_name: state.placeGroups.find(
          (group) => group.id === payload.place_group_id,
        )?.name ?? null,
        floor: payload.floor ? String(payload.floor) : null,
        capacity: Number(payload.capacity || 2),
        base_rate: String(payload.base_rate || "0.00"),
        currency: String(payload.currency || "NGN"),
        amenities: Array.isArray(payload.amenities)
          ? (payload.amenities as unknown[]).map(String)
          : [],
        status: "available",
        housekeeping_status: "clean",
        current_stay_id: null,
        current_guest_name: null,
        next_arrival: null,
        next_guest_name: null,
        maintenance_open: 0,
        updated_at: NOW,
      };
      state.rooms.push(created);
      return fulfill(route, created);
    }
    const roomMatch = path.match(/^\/admin\/hospitality\/rooms\/([^/]+)$/);
    if (roomMatch && method === "PATCH") {
      state.mutations.push("hospitality.room.update");
      const item = state.rooms.find((entry) => entry.id === roomMatch[1]);
      if (item) Object.assign(item, payload, { updated_at: NOW });
      return fulfill(route, item ?? null);
    }
    const roomStatusMatch = path.match(
      /^\/admin\/hospitality\/rooms\/([^/]+)\/status$/,
    );
    if (roomStatusMatch && method === "POST") {
      state.mutations.push("hospitality.room.status");
      const item = state.rooms.find((entry) => entry.id === roomStatusMatch[1]);
      if (item) {
        item.status = String(payload.status || "available");
        item.updated_at = NOW;
      }
      return fulfill(route, item ?? null);
    }
    if (path === "/admin/hospitality/availability" && method === "GET") {
      const from = url.searchParams.get("from") || "2026-12-28";
      const to = url.searchParams.get("to") || "2027-01-10";
      const days: string[] = [];
      const cursor = new Date(`${from}T12:00:00Z`);
      const end = new Date(`${to}T12:00:00Z`);
      while (cursor <= end && days.length < 45) {
        days.push(cursor.toISOString().slice(0, 10));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
      return fulfill(
        route,
        state.rooms.map((room) => ({
          room,
          days: days.map((date, index) => {
            const occupied =
              room.id === "place-hospitality-room-101" && index === 0;
            const reserved =
              room.id === "place-hospitality-room-102" && index === 1;
            return {
              date,
              status: occupied
                ? "occupied"
                : reserved
                  ? "reserved"
                  : "available",
              stay_id: occupied ? state.stays[0]?.id : reserved ? state.stays[1]?.id : null,
              guest_name: occupied
                ? "Ada Guest"
                : reserved
                  ? "Ada Future"
                  : null,
            };
          }),
        })),
      );
    }
    if (path === "/admin/hospitality/housekeeping" && method === "GET") {
      const status = url.searchParams.get("status");
      return fulfill(
        route,
        state.housekeeping.filter(
          (item) => !status || item.status === status || status === "all",
        ),
      );
    }
    const housekeepingDetailMatch = path.match(
      /^\/admin\/hospitality\/housekeeping\/([^/]+)$/,
    );
    if (housekeepingDetailMatch && method === "GET") {
      const task = state.housekeeping.find(
        (item) =>
          item.id === housekeepingDetailMatch[1] ||
          item.room_id === housekeepingDetailMatch[1],
      );
      const room = state.rooms.find(
        (item) => item.id === (task?.room_id ?? housekeepingDetailMatch[1]),
      );
      return fulfill(route, {
        room,
        task,
        history: [],
      });
    }
    if (housekeepingDetailMatch && method === "PATCH") {
      state.mutations.push("hospitality.housekeeping.update");
      const task = state.housekeeping.find(
        (item) => item.id === housekeepingDetailMatch[1],
      );
      if (task) {
        Object.assign(task, payload, { updated_at: NOW });
        const room = state.rooms.find((item) => item.id === task.room_id);
        if (room && payload.status) {
          room.housekeeping_status = payload.status;
        }
      }
      return fulfill(route, task ?? null);
    }
    if (path === "/admin/hospitality/service-requests") {
      if (method === "GET") {
        const status = url.searchParams.get("status");
        return fulfill(
          route,
          state.serviceRequests.filter(
            (item) => !status || status === "all" || item.status === status,
          ),
        );
      }
    }
    const serviceRequestMatch = path.match(
      /^\/admin\/hospitality\/service-requests\/([^/]+)$/,
    );
    if (serviceRequestMatch && method === "PATCH") {
      state.mutations.push("hospitality.service_request.act");
      const item = state.serviceRequests.find(
        (entry) => entry.id === serviceRequestMatch[1],
      );
      if (item) {
        const action = String(payload.action || "");
        item.status =
          action === "quote"
            ? "quoted"
            : action === "decline"
              ? "declined"
              : action === "fulfill"
                ? "fulfilled"
                : item.status;
        if (payload.quote_description) {
          item.quote_description = String(payload.quote_description);
        }
        if (payload.quoted_amount) {
          item.quoted_amount = String(payload.quoted_amount);
          item.currency = "NGN";
        }
      }
      return fulfill(route, item ?? null);
    }
    if (path === "/admin/hospitality/stay-extension-requests" && method === "GET") {
      return fulfill(route, []);
    }
    if (path === "/admin/hospitality/guests" && method === "GET") {
      const search = url.searchParams.get("search");
      const status = url.searchParams.get("status");
      const items = state.guestDetails
        .map((guest) => {
          const copy = { ...guest };
          delete copy.stays;
          return copy;
        })
        .filter(
          (item) =>
            searchMatches(item, search) &&
            (!status || item.stay_status === status),
        );
      return nextPage(items);
    }
    const guestDetailMatch = path.match(
      /^\/admin\/hospitality\/guests\/([^/]+)$/,
    );
    if (guestDetailMatch && method === "GET") {
      return fulfill(
        route,
        state.guestDetails.find(
          (guest) => guest.party_id === guestDetailMatch[1],
        ) ?? null,
      );
    }
    if (path === "/admin/hospitality/stays" && method === "GET") {
      const status = url.searchParams.get("status");
      const items = state.stays.map((stay) => {
        const item = stay as Json;
        const folio = record(state.folios[String(item.id)]);
        return {
          ...item,
          folio_summary:
            item.status !== "reserved" && Object.keys(folio).length
              ? {
                  total: folio.total,
                  paid: folio.paid,
                  balance: folio.balance,
                  currency: folio.currency,
                  status: folio.status,
                }
              : null,
        };
      });
      return nextPage(
        items.filter((stay) => !status || record(stay).status === status),
      );
    }
    if (path === "/admin/hospitality/stays" && method === "POST") {
      state.mutations.push("hospitality.stay.create");
      return fulfill(route, state.stays[0]);
    }
    const stayFolioMatch = path.match(
      /^\/admin\/hospitality\/stays\/([^/]+)\/folio$/,
    );
    if (stayFolioMatch && method === "GET") {
      return fulfill(route, state.folios[stayFolioMatch[1]] ?? null);
    }
    if (stayFolioMatch && method === "POST") {
      const folio = state.folios[stayFolioMatch[1]];
      if (folio) {
        if (path.endsWith("/lines")) {
          state.mutations.push("hospitality.folio.line.create");
          const amount = String(payload.amount || "0.00");
          const lines = Array.isArray(folio.lines)
            ? [...(folio.lines as Json[])]
            : [];
          lines.push({
            id: `folio-line-journey-${lines.length + 1}`,
            description: String(payload.description || "Charge"),
            category: String(payload.category || "charge"),
            amount,
            currency: folio.currency,
            created_at: NOW,
          });
          folio.lines = lines;
          folio.total = (
            Number(folio.total) + Number(amount)
          ).toFixed(2);
          folio.balance = (
            Number(folio.balance) + Number(amount)
          ).toFixed(2);
        }
        return fulfill(route, folio);
      }
      return fulfill(route, null);
    }
    const folioLinesMatch = path.match(
      /^\/admin\/hospitality\/stays\/([^/]+)\/folio\/lines$/,
    );
    if (folioLinesMatch && method === "POST") {
      state.mutations.push("hospitality.folio.line.create");
      const folio = state.folios[folioLinesMatch[1]];
      if (folio) {
        const lines = Array.isArray(folio.lines)
          ? [...(folio.lines as Json[])]
          : [];
        const amount = String(payload.amount || "0.00");
        lines.push({
          id: `folio-line-journey-${lines.length + 1}`,
          description: String(payload.description || "Charge"),
          category: String(payload.category || "charge"),
          amount,
          currency: folio.currency,
          created_at: NOW,
        });
        folio.lines = lines;
        folio.total = (Number(folio.total) + Number(amount)).toFixed(2);
        folio.balance = (Number(folio.balance) + Number(amount)).toFixed(2);
      }
      return fulfill(route, folio ?? null);
    }
    const folioPaymentsMatch = path.match(
      /^\/admin\/hospitality\/stays\/([^/]+)\/folio\/payments$/,
    );
    if (folioPaymentsMatch && method === "POST") {
      state.mutations.push("hospitality.folio.payment.create");
      const folio = state.folios[folioPaymentsMatch[1]];
      if (folio) {
        const lines = Array.isArray(folio.lines)
          ? [...(folio.lines as Json[])]
          : [];
        const amount = String(payload.amount || "0.00");
        lines.push({
          id: `folio-line-journey-${lines.length + 1}`,
          description: "Guest payment",
          category: "payment",
          amount,
          currency: folio.currency,
          created_at: NOW,
        });
        folio.lines = lines;
        folio.paid = (Number(folio.paid) + Number(amount)).toFixed(2);
        folio.balance = (Number(folio.balance) - Number(amount)).toFixed(2);
      }
      return fulfill(route, folio ?? null);
    }
    const stayActionMatch = path.match(
      /^\/admin\/hospitality\/stays\/([^/]+)\/(check-in|check-out)$/,
    );
    if (stayActionMatch && method === "POST") {
      state.mutations.push(`hospitality.stay.${stayActionMatch[2]}`);
      const stay = state.stays.find((item) => item.id === stayActionMatch[1]);
      if (stay) {
        if (stayActionMatch[2] === "check-in") {
          stay.status = "checked_in";
          stay.actual_check_in = NOW;
        } else {
          stay.status = "checked_out";
          stay.actual_check_out = NOW;
        }
      }
      return fulfill(route, stay ?? null);
    }
    const stayMatch = path.match(/^\/admin\/hospitality\/stays\/([^/]+)$/);
    if (stayMatch && method === "GET") {
      return fulfill(
        route,
        state.stays.find((item) => item.id === stayMatch[1]) ?? null,
      );
    }
    if (stayMatch && method === "PATCH") {
      state.mutations.push("hospitality.stay.update");
      const stay = state.stays.find((item) => item.id === stayMatch[1]);
      if (stay) Object.assign(stay, payload, { updated_at: NOW });
      return fulfill(route, stay ?? null);
    }

    await route.fallback();
  });

  return state;
}

export async function setupDomainJourney(
  context: BrowserContext,
  page: Page,
  domain: DomainUseCase,
) {
  const journey = createDomainJourney(domain);
  const api = await installCanonicalApi(page, journey.canonical);
  const domainApi = await installDomainJourneyApi(page, journey.data);
  const tenant = await seedSession(context, journey.session);
  return { ...journey, api, state: domainApi, tenant };
}
