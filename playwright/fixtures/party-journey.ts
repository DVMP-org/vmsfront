import type { BrowserContext, Page, Route } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "./canonical-api";

type Json = Record<string, unknown>;

const ORGANIZATION_SLUG = vmsConfig.organizationSlug;
const ORGANIZATION_ID = `org-${ORGANIZATION_SLUG}`;
const SITE_ID = "site-harbour";
const SITE_NAME = "Harbour Residences";
const BUILDING_ID = "place-harbour-building";
const PLACE_ID = "place-harbour-2b";
const PLACE_NAME = "Flat 2B";
const ADDRESS = "19 Marina Road, Lagos";
const SITE_TIMEZONE = "Africa/Lagos";
const PARTY_ID = "party-e2e";
const PARTY_NAME = "Ada Resident";
const PARTY_EMAIL = "ada.resident@example.test";
const USER_ID = "user-ada-resident";
const NOW = "2026-12-29T09:00:00Z";

function record(value: unknown): Json {
  return value && typeof value === "object" ? (value as Json) : {};
}

function paginated(items: Json[], page = 1, pageSize = 25) {
  const total = items.length;
  const totalPages = total ? Math.ceil(total / pageSize) : 0;
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page,
    page_size: pageSize,
    total,
    total_pages: totalPages,
    has_next: start + pageSize < total,
    has_previous: page > 1,
  };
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

function makeUser() {
  return {
    id: USER_ID,
    first_name: "Ada",
    last_name: "Resident",
    name: PARTY_NAME,
    email: PARTY_EMAIL,
    phone: "+2348010000001",
    address: `${PLACE_NAME}, ${ADDRESS}`,
    location: null,
    avatar_url: null,
    is_verified: true,
    is_active: true,
  };
}

function makePlace() {
  return {
    id: PLACE_ID,
    site_id: SITE_ID,
    site_name: SITE_NAME,
    parent_id: BUILDING_ID,
    name: PLACE_NAME,
    slug: "flat-2b",
    kind: "unit",
    building_type: "residential",
    use_case: "residential",
    effective_use_case: "residential",
    description: "Two-bedroom residence",
    address: ADDRESS,
    is_active: true,
    updated_at: "2026-11-08T04:20:00Z",
    ancestors: [],
    children: [],
  };
}

function makeParty(
  id = PARTY_ID,
  displayName = PARTY_NAME,
  email = PARTY_EMAIL,
) {
  return {
    id,
    kind: "person",
    display_name: displayName,
    email,
    avatar_url: null,
    is_active: true,
    organization_id: ORGANIZATION_ID,
  };
}

function makeRelationship(
  id: string,
  party: Json,
  role: string,
  status = "active",
): Json {
  const place = makePlace();
  return {
    id,
    site_id: SITE_ID,
    is_super_admin: false,
    organization_id: ORGANIZATION_ID,
    place_id: PLACE_ID,
    party_id: party.id,
    role,
    status,
    effective_from: "2026-01-01T00:00:00Z",
    effective_to: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    party,
    place,
  };
}

function buildJourneyData() {
  const user = makeUser();
  const place = makePlace();
  const party = makeParty();
  const relationship = makeRelationship("relationship-ada-resident", party, "resident");
  const householdParty = makeParty(
    "party-tunde",
    "Tunde Resident",
    "tunde.resident@example.test",
  );
  const householdRelationship = makeRelationship(
    "relationship-tunde-household",
    householdParty,
    "household_member",
  );

  const announcements = [
    {
      id: "announcement-water",
      title: "Water shutdown tomorrow",
      body: "Water will be off between 09:00 and 13:00 tomorrow while the main pump is serviced.\n\nPlease store enough water for the morning.",
      priority: "urgent",
      published_at: "2026-12-28T15:00:00Z",
      is_pinned: true,
    },
    {
      id: "announcement-lift",
      title: "Lift servicing on Friday",
      body: "The east lift will be serviced on Friday morning. Use the west lift while work is underway.",
      priority: "normal",
      published_at: "2026-12-27T10:00:00Z",
      is_pinned: false,
    },
    {
      id: "announcement-recycling",
      title: "Recycling collection day",
      body: "Recycling is collected every Wednesday. Please rinse containers before putting them out.",
      priority: "low",
      published_at: "2026-12-22T08:00:00Z",
      is_pinned: false,
    },
  ];

  const invitations = [
    {
      id: "invitation-ada-upcoming",
      created_by_user_id: USER_ID,
      host_party_id: PARTY_ID,
      site_id: SITE_ID,
      destination_place_id: PLACE_ID,
      code: "VIS-9001",
      qr_code_url: null,
      status: "ready",
      display_status: "ready",
      valid_from: "2026-12-30T08:00:00Z",
      valid_to: "2026-12-30T18:00:00Z",
      max_uses: 2,
      uses_count: 0,
      purpose: "Family visit",
      additional_information: null,
      requested_at: "2026-12-28T09:00:00Z",
      decided_at: null,
      host_party: { display_name: PARTY_NAME },
      destination_place: {
        id: PLACE_ID,
        name: PLACE_NAME,
        kind: "unit",
        address: ADDRESS,
      },
      guests: [
        {
          id: "guest-maya",
          display_name_snapshot: "Maya Okafor",
          email_snapshot: "maya@example.test",
          phone_snapshot: "+2348010000101",
          suffix: "001",
          state: "not_checked_in",
          has_checked_in: false,
        },
      ],
    },
    {
      id: "invitation-ada-on-site",
      created_by_user_id: USER_ID,
      host_party_id: PARTY_ID,
      site_id: SITE_ID,
      destination_place_id: PLACE_ID,
      code: "VIS-9002",
      qr_code_url: null,
      status: "ready",
      display_status: "active",
      valid_from: "2026-12-29T07:00:00Z",
      valid_to: "2026-12-29T21:00:00Z",
      max_uses: 1,
      uses_count: 1,
      purpose: "Delivery",
      additional_information: null,
      requested_at: "2026-12-28T12:00:00Z",
      decided_at: null,
      host_party: { display_name: PARTY_NAME },
      destination_place: {
        id: PLACE_ID,
        name: PLACE_NAME,
        kind: "unit",
        address: ADDRESS,
      },
      guests: [
        {
          id: "guest-daniel",
          display_name_snapshot: "Daniel Mensah",
          email_snapshot: "daniel@example.test",
          phone_snapshot: null,
          suffix: "001",
          state: "checked_in",
          has_checked_in: true,
        },
      ],
    },
    {
      id: "invitation-ada-past",
      created_by_user_id: USER_ID,
      host_party_id: PARTY_ID,
      site_id: SITE_ID,
      destination_place_id: PLACE_ID,
      code: "VIS-8801",
      qr_code_url: null,
      status: "expired",
      display_status: "expired",
      valid_from: "2026-12-15T08:00:00Z",
      valid_to: "2026-12-15T18:00:00Z",
      max_uses: 1,
      uses_count: 1,
      purpose: "Maintenance visit",
      additional_information: null,
      requested_at: "2026-12-10T09:00:00Z",
      decided_at: "2026-12-10T10:00:00Z",
      host_party: { display_name: PARTY_NAME },
      destination_place: {
        id: PLACE_ID,
        name: PLACE_NAME,
        kind: "unit",
        address: ADDRESS,
      },
      guests: [
        {
          id: "guest-chris",
          display_name_snapshot: "Chris Contractor",
          email_snapshot: null,
          phone_snapshot: "+2348010000102",
          suffix: "001",
          state: "checked_out",
          has_checked_in: true,
        },
      ],
    },
  ];

  const movements = [
    {
      id: "movement-maya-entry",
      gate_name: "Main Gate",
      place_name: PLACE_NAME,
      direction: "entry",
      outcome: "allowed",
      reason_code: "authorization_valid",
      subject_type: "visitor",
      occurred_at: "2026-12-29T08:05:00Z",
      person_name: "Maya Okafor",
      credential_type: "invitation_code",
      credential_reference: "VIS-9001-001",
      subject_key: "maya-okafor",
      invitation_code: "VIS-9001",
      guest_suffix: "001",
    },
    {
      id: "movement-maya-exit",
      gate_name: "Main Gate",
      place_name: PLACE_NAME,
      direction: "exit",
      outcome: "allowed",
      reason_code: "authorization_valid",
      subject_type: "visitor",
      occurred_at: "2026-12-29T11:40:00Z",
      person_name: "Maya Okafor",
      credential_type: "invitation_code",
      credential_reference: "VIS-9001-001",
      subject_key: "maya-okafor",
      invitation_code: "VIS-9001",
      guest_suffix: "001",
    },
    {
      id: "movement-ada-entry",
      gate_name: "Main Gate",
      place_name: PLACE_NAME,
      direction: "entry",
      outcome: "allowed",
      reason_code: "badge_valid",
      subject_type: "party",
      occurred_at: "2026-12-29T07:15:00Z",
      person_name: PARTY_NAME,
      credential_type: "badge_qr",
      credential_reference: "BADGE-ADA-001",
      subject_key: "ada-resident",
      invitation_code: null,
      guest_suffix: null,
    },
  ];

  const charges = [
    {
      id: "charge-schedule-service",
      title: "Monthly service charge",
      definition_id: "charge-def-service",
      assignment_id: "assignment-ada-service",
      due_date: "2026-12-30T09:00:00Z",
      amount: "25000.00",
      balance: "25000.00",
      currency: "NGN",
      status: "scheduled",
      display_status: "outstanding",
      is_mine: true,
      responsible_party_id: PARTY_ID,
      responsible_party_name: PARTY_NAME,
      responsible_party_status: "active",
      can_pay: true,
      pay_blocked_reason: null,
      recurrence: "monthly",
      is_recurring: true,
      is_flexible: false,
      cadence_selectable: false,
      cadence_changeable: true,
      acknowledged_cadence: null,
      acknowledged_at: null,
    },
    {
      id: "charge-schedule-waste",
      title: "Waste management levy",
      definition_id: "charge-def-waste",
      assignment_id: "assignment-ada-waste",
      due_date: "2027-01-05T09:00:00Z",
      amount: "36000.00",
      balance: "36000.00",
      currency: "NGN",
      status: "scheduled",
      display_status: "outstanding",
      is_mine: true,
      responsible_party_id: PARTY_ID,
      responsible_party_name: PARTY_NAME,
      responsible_party_status: "active",
      can_pay: false,
      pay_blocked_reason: "Choose how often to pay this flexible fee first.",
      recurrence: "monthly",
      is_recurring: true,
      is_flexible: true,
      cadence_selectable: true,
      cadence_changeable: true,
      acknowledged_cadence: null,
      acknowledged_at: null,
    },
    {
      id: "charge-schedule-water",
      title: "Water usage November",
      definition_id: "charge-def-water",
      assignment_id: "assignment-ada-water",
      due_date: "2026-11-15T09:00:00Z",
      amount: "8400.00",
      balance: "0.00",
      currency: "NGN",
      status: "paid",
      display_status: "paid",
      is_mine: true,
      responsible_party_id: PARTY_ID,
      responsible_party_name: PARTY_NAME,
      responsible_party_status: "active",
      can_pay: false,
      pay_blocked_reason: null,
      recurrence: "monthly",
      is_recurring: true,
      is_flexible: false,
      cadence_selectable: false,
      cadence_changeable: false,
      acknowledged_cadence: null,
      acknowledged_at: null,
    },
  ];

  const lease = {
    id: "lease-ada-1",
    reference: "RES-2026-001",
    kind: "residential",
    status: "pending_signature",
    starts_at: "2027-01-01T00:00:00Z",
    ends_at: "2027-12-31T00:00:00Z",
    rent_amount: "1200000.00",
    currency: "NGN",
    rent_cadence: "monthly",
    deposit_amount: "100000.00",
    notice_days: 30,
    signed_at: null,
    accepted_at: null,
    activation_payment_requirement: "first_installment_required",
    cadence_selection: "party_selectable",
    charge_lines: [
      {
        id: "lease-line-service",
        name: "Service charge",
        amount: "36000.00",
        currency: "NGN",
        recurrence: "monthly",
        accepted_recurrence: null,
        installment_count: 12,
        installment_amount: "3000.00",
        last_installment_amount: "3000.00",
        status: "active",
      },
    ],
    documents: [
      {
        id: "lease-doc-agreement",
        title: "Tenancy agreement",
        url: "/files/tenancy-agreement.pdf",
        requires_acknowledgement: true,
        acknowledged_at: null,
      },
      {
        id: "lease-doc-rules",
        title: "Building rules",
        url: "/files/building-rules.pdf",
        requires_acknowledgement: false,
        acknowledged_at: null,
      },
    ],
    document_folders: [{ id: "lease-folder-1", name: "Agreements" }],
  };

  const maintenanceRequests = [
    {
      id: "maintenance-ada-tap",
      title: "Leaking kitchen tap",
      description: "The kitchen tap drips continuously when closed.",
      category: "plumbing",
      priority: "high",
      status: "in_progress",
      created_at: "2026-12-27T10:30:00Z",
    },
  ];

  const documents = [
    {
      id: "document-building-rules",
      site_id: SITE_ID,
      place_id: PLACE_ID,
      folder_id: null,
      file_id: "file-building-rules",
      template_document_id: null,
      title: "Building rules",
      description: "Community rules for residents and their guests.",
      category: "policy",
      is_template: false,
      requires_acknowledgement: true,
      expires_on: null,
      original_name: "building-rules.pdf",
      mime_type: "application/pdf",
      size_bytes: 2048,
      url: "/files/building-rules.pdf",
      created_at: "2026-12-01T09:00:00Z",
      updated_at: "2026-12-01T09:00:00Z",
      acknowledged: false,
      acknowledged_at: null,
      acknowledgement_count: 1,
      linked_record_count: 0,
    },
    {
      id: "document-fire-safety",
      site_id: SITE_ID,
      place_id: PLACE_ID,
      folder_id: null,
      file_id: "file-fire-safety",
      template_document_id: null,
      title: "Fire safety certificate",
      description: "Annual fire safety certificate for Harbour Residences.",
      category: "permit",
      is_template: false,
      requires_acknowledgement: false,
      expires_on: "2027-03-31",
      original_name: "fire-safety-certificate.pdf",
      mime_type: "application/pdf",
      size_bytes: 4096,
      url: "/files/fire-safety-certificate.pdf",
      created_at: "2026-11-01T09:00:00Z",
      updated_at: "2026-11-01T09:00:00Z",
      acknowledged: true,
      acknowledged_at: "2026-11-05T10:00:00Z",
      acknowledgement_count: 1,
      linked_record_count: 0,
    },
  ];

  const forumCategories = [
    {
      id: "forum-category-neighbours",
      name: "Neighbours",
      description: "Local community conversations",
      topic_count: 1,
    },
    {
      id: "forum-category-events",
      name: "Events",
      description: "Meetups and activities at the Site",
      topic_count: 0,
    },
  ];

  const forumTopics = [
    {
      id: "forum-topic-planting",
      category_id: "forum-category-neighbours",
      category_name: "Neighbours",
      title: "Courtyard planting plan",
      author_id: "party-tunde",
      author_name: "Tunde Resident",
      is_pinned: true,
      is_locked: false,
      posts_count: 2,
      created_at: "2026-12-20T09:00:00Z",
      last_post_at: "2026-12-21T10:30:00Z",
      is_unread: false,
    },
  ];

  const forumPosts: Record<string, Json[]> = {
    "forum-topic-planting": [
      {
        id: "forum-post-1",
        author_id: "party-tunde",
        author_name: "Tunde Resident",
        content: "I would like to add herbs and a few native shrubs to the courtyard beds.",
        is_deleted: false,
        posted_by_admin: false,
        created_at: "2026-12-20T09:00:00Z",
        edited_at: null,
      },
      {
        id: "forum-post-2",
        author_id: "party-maya",
        author_name: "Maya Neighbour",
        content: "Native shrubs would need very little watering once they settle in.",
        is_deleted: false,
        posted_by_admin: false,
        created_at: "2026-12-21T10:30:00Z",
        edited_at: null,
      },
    ],
  };

  const walletSummary = {
    wallet_id: "wallet-ada-ngn",
    organization_id: ORGANIZATION_ID,
    party_id: PARTY_ID,
    currency: "NGN",
    status: "active",
    posted_minor: 7500000,
    held_minor: 0,
    available_minor: 7500000,
    posted: "75000.00",
    held: "0.00",
    available: "75000.00",
    as_of: NOW,
  };

  const walletActivity = [
    {
      id: "journal-funding",
      reference: "WAL-FUND-001",
      kind: "funding",
      description: "Wallet top-up",
      source_module: "wallet",
      source_reference: "TOPUP-001",
      site_id: SITE_ID,
      place_id: PLACE_ID,
      amount: "100000.00",
      amount_minor: 10000000,
      currency: "NGN",
      direction: "credit",
      created_at: "2026-12-20T08:00:00Z",
      lines: [
        {
          account: "gateway_clearing",
          direction: "debit",
          amount: "100000.00",
          amount_minor: 10000000,
        },
        {
          account: "party_wallet",
          direction: "credit",
          amount: "100000.00",
          amount_minor: 10000000,
        },
      ],
    },
    {
      id: "journal-settlement",
      reference: "WAL-PAY-002",
      kind: "settlement",
      description: "Water usage November",
      source_module: "billing",
      source_reference: "charge-schedule-water",
      site_id: SITE_ID,
      place_id: PLACE_ID,
      amount: "8400.00",
      amount_minor: 840000,
      currency: "NGN",
      direction: "debit",
      created_at: "2026-12-18T12:00:00Z",
      lines: [
        {
          account: "party_wallet",
          direction: "debit",
          amount: "8400.00",
          amount_minor: 840000,
        },
        {
          account: "charge_revenue",
          direction: "credit",
          amount: "8400.00",
          amount_minor: 840000,
        },
      ],
    },
    {
      id: "journal-refund",
      reference: "WAL-REF-003",
      kind: "refund",
      description: "Duplicate top-up refund",
      source_module: "wallet",
      source_reference: "REFUND-003",
      site_id: SITE_ID,
      place_id: PLACE_ID,
      amount: "5000.00",
      amount_minor: 500000,
      currency: "NGN",
      direction: "credit",
      created_at: "2026-12-15T09:00:00Z",
      lines: [
        {
          account: "gateway_clearing",
          direction: "debit",
          amount: "5000.00",
          amount_minor: 500000,
        },
        {
          account: "party_wallet",
          direction: "credit",
          amount: "5000.00",
          amount_minor: 500000,
        },
      ],
    },
  ];

  const fundingIntents = [
    {
      id: "funding-intent-pending",
      reference: "WAL-TOPUP-001",
      amount: "10000.00",
      amount_minor: 1000000,
      currency: "NGN",
      status: "pending",
      gateway: "paystack",
      created_at: "2026-12-29T08:00:00Z",
      verified_at: null,
      failure_reason: null,
    },
  ];

  return {
    user,
    place,
    party,
    relationship,
    householdRelationship,
    announcements,
    invitations,
    movements,
    charges,
    lease,
    maintenanceRequests,
    documents,
    forumCategories,
    forumTopics,
    forumPosts,
    walletSummary,
    walletActivity,
    fundingIntents,
  };
}

export interface PartyJourneyState {
  mutations: string[];
  invitations: Json[];
  movements: Json[];
  charges: Json[];
  lease: Json;
  maintenanceRequests: Json[];
  documents: Json[];
  forumCategories: Json[];
  forumTopics: Json[];
  forumPosts: Record<string, Json[]>;
  members: Json[];
  walletSummary: Json;
  walletActivity: Json[];
  fundingIntents: Json[];
  lastAcceptPayload: Json | null;
}

export function createPartyJourney() {
  const data = buildJourneyData();
  const options = {
    role: "occupant" as const,
    useCase: "residential" as const,
    sessionUser: data.user,
    places: [data.place],
    sites: [
      {
        id: SITE_ID,
        organization_id: ORGANIZATION_ID,
        parent_site_id: null,
        name: SITE_NAME,
        slug: "harbour-residences",
        use_case: "residential",
        description: "Flagship residential community on Marina Road.",
        address: ADDRESS,
        timezone: SITE_TIMEZONE,
        is_active: true,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
      },
    ],
    invitations: data.invitations,
    gates: [
      {
        id: "gate-main",
        name: "Main Gate",
        slug: "main-gate",
        site_id: SITE_ID,
        is_default: true,
        admin_ids: [],
        dependency_id: null,
        created_at: "2026-11-01T08:00:00Z",
        updated_at: "2026-11-08T07:00:00Z",
        gate_admins: [],
        dependencies: [],
      },
    ],
  };

  const state: PartyJourneyState = {
    mutations: [],
    invitations: data.invitations.map((item) => ({ ...item })),
    movements: data.movements.map((item) => ({ ...item })),
    charges: data.charges.map((item) => ({ ...item })),
    lease: { ...data.lease },
    maintenanceRequests: data.maintenanceRequests.map((item) => ({ ...item })),
    documents: data.documents.map((item) => ({ ...item })),
    forumCategories: data.forumCategories.map((item) => ({ ...item })),
    forumTopics: data.forumTopics.map((item) => ({ ...item })),
    forumPosts: Object.fromEntries(
      Object.entries(data.forumPosts).map(([key, posts]) => [
        key,
        posts.map((post) => ({ ...post })),
      ]),
    ),
    members: [
      stateRelationship(data.relationship),
      stateRelationship(data.householdRelationship),
    ],
    walletSummary: { ...data.walletSummary },
    walletActivity: data.walletActivity.map((item) => ({ ...item })),
    fundingIntents: data.fundingIntents.map((item) => ({ ...item })),
    lastAcceptPayload: null,
  };

  return { data, options, state };
}

function stateRelationship(value: Json): Json {
  return structuredClone(value);
}

function chargeDefinitions(state: PartyJourneyState) {
  const byDefinition = new Map<string, Json>();
  for (const charge of state.charges) {
    const definitionId = String(charge.definition_id || "");
    const existing = byDefinition.get(definitionId);
    const open = Number(charge.balance) > 0 && charge.status !== "void";
    if (!existing) {
      byDefinition.set(definitionId, {
        definition_id: definitionId,
        title: String(charge.title || "Charge"),
        recurrence: String(charge.recurrence || "monthly"),
        is_recurring: Boolean(charge.is_recurring),
        is_flexible: Boolean(charge.is_flexible),
        cadence_selectable: Boolean(charge.cadence_selectable),
        amount: String(charge.amount || "0.00"),
        currency: String(charge.currency || "NGN"),
        schedule_count: 1,
        open_count: open ? 1 : 0,
        outstanding: open ? String(charge.balance) : "0.00",
        outstanding_mine:
          open && charge.is_mine !== false ? String(charge.balance) : "0.00",
        paid: open ? "0.00" : String(charge.amount),
        next_due_date: open ? charge.due_date : null,
        last_due_date: charge.due_date,
        can_pay: Boolean(charge.can_pay),
        acknowledged_cadence: charge.acknowledged_cadence ?? null,
        status: open
          ? charge.is_flexible && !charge.acknowledged_cadence
            ? "awaiting_acknowledgement"
            : "outstanding"
          : "paid",
      });
    } else {
      existing.schedule_count = Number(existing.schedule_count) + 1;
      if (open) {
        existing.open_count = Number(existing.open_count) + 1;
        existing.outstanding = (
          Number(existing.outstanding) + Number(charge.balance)
        ).toFixed(2);
        if (charge.is_mine !== false) {
          existing.outstanding_mine = (
            Number(existing.outstanding_mine) + Number(charge.balance)
          ).toFixed(2);
        }
      } else {
        existing.paid = (Number(existing.paid) + Number(charge.amount)).toFixed(
          2,
        );
      }
    }
  }
  return [...byDefinition.values()];
}

function walletTrend(url: URL) {
  const days = Math.max(1, Number(url.searchParams.get("days") || 30));
  const timezone = url.searchParams.get("timezone") || "UTC";
  const end = new Date("2026-12-29T00:00:00Z").getTime();
  const rows = Array.from({ length: days }, (_, index) => {
    const date = new Date(
      end - (days - 1 - index) * 86_400_000,
    )
      .toISOString()
      .slice(0, 10);
    const opening = 5000000 + index * 100000;
    const credits = index % 5 === 0 ? 500000 : 0;
    const debits = index % 7 === 0 ? 840000 : 0;
    return {
      date,
      opening_minor: opening,
      closing_minor: opening + credits - debits,
      credits_minor: credits,
      debits_minor: debits,
      categories: [
        ...(credits
          ? [
              {
                kind: "funding",
                credits_minor: credits,
                debits_minor: 0,
                transaction_count: 1,
              },
            ]
          : []),
        ...(debits
          ? [
              {
                kind: "settlement",
                credits_minor: 0,
                debits_minor: debits,
                transaction_count: 1,
              },
            ]
          : []),
      ],
    };
  });
  return { currency: "NGN", timezone, days: rows };
}

async function installPartyJourneyApi(
  page: Page,
  input: ReturnType<typeof createPartyJourney>,
) {
  const { data, state } = input;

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

    const placePrefix = `/workspace/places/${PLACE_ID}`;

    if (method === "GET" && path === `${placePrefix}/context`) {
      return fulfill(route, {
        place: data.place,
        party: data.party,
        relationships: state.members.filter(
          (member) => member.party_id === PARTY_ID,
        ),
        is_place_admin: true,
        guest_access_expired: false,
        effective_use_case: "residential",
        modules: [
          "properties",
          "people",
          "billing",
          "access_control",
          "maintenance",
          "communication",
          "forum",
          "documents",
          "contractors",
          "residential",
          "leases",
        ],
        maintenance_categories: [
          "plumbing",
          "electrical",
          "hvac",
          "general",
        ],
        organization_id: ORGANIZATION_ID,
        site_id: SITE_ID,
        site_timezone: SITE_TIMEZONE,
        active_plugins: [],
        assistant: {
          available: false,
          reason: "workspace_unsupported",
          module: "ai_assistant",
          workspace: "organization",
          principal: null,
          module_enabled: false,
          entitled: false,
          provider_configured: false,
          usage: null,
          entitlement: null,
        },
        plugin_navigation: [],
        plugin_pages: [],
      });
    }

    if (method === "GET" && path === `${placePrefix}/announcements`) {
      return fulfill(route, data.announcements);
    }

    if (method === "GET" && path === `${placePrefix}/maintenance`) {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      return fulfill(
        route,
        paginated(state.maintenanceRequests, pageNumber, pageSize),
      );
    }
    if (method === "POST" && path === `${placePrefix}/maintenance`) {
      state.mutations.push("workspace.maintenance.create");
      const request = {
        id: `maintenance-ada-${state.maintenanceRequests.length + 1}`,
        title: String(payload.title || "Maintenance request"),
        description: String(payload.description || ""),
        category: String(payload.category || "plumbing"),
        priority: String(payload.priority || "normal"),
        status: "open",
        created_at: NOW,
      };
      state.maintenanceRequests.unshift(request);
      return fulfill(route, request);
    }

    if (method === "GET" && path === `${placePrefix}/movements`) {
      const subjectKey = url.searchParams.get("subject_key");
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      const rows = subjectKey
        ? state.movements.filter(
            (movement) => String(movement.subject_key) === subjectKey,
          )
        : state.movements;
      const start = (pageNumber - 1) * pageSize;
      return fulfill(route, {
        items: rows.slice(start, start + pageSize),
        has_more: start + pageSize < rows.length,
      });
    }

    if (method === "GET" && path === `${placePrefix}/charges/definitions`) {
      const items = chargeDefinitions(state);
      return fulfill(route, { items, total: items.length });
    }
    if (
      method === "GET" &&
      /^\/workspace\/places\/[^/]+\/charges\/assignments\/[^/]+\/plan$/.test(
        path,
      )
    ) {
      const assignmentId = path.split("/").at(-2) || "";
      return fulfill(route, {
        assignment_id: assignmentId,
        currency: "NGN",
        tenure_total: "36000.00",
        tenure_start: "2027-01-01T00:00:00Z",
        tenure_end: "2027-12-31T00:00:00Z",
        is_flexible: true,
        changeable: true,
        options: [
          {
            cadence: "monthly",
            installment_count: 12,
            installment_amount: "3000.00",
            last_installment_amount: "3000.00",
          },
          {
            cadence: "quarterly",
            installment_count: 4,
            installment_amount: "9000.00",
            last_installment_amount: "9000.00",
          },
          {
            cadence: "biannual",
            installment_count: 2,
            installment_amount: "18000.00",
            last_installment_amount: "18000.00",
          },
          {
            cadence: "yearly",
            installment_count: 1,
            installment_amount: "36000.00",
            last_installment_amount: "36000.00",
          },
        ],
      });
    }
    if (method === "GET" && path === `${placePrefix}/charges`) {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      const definitionId = url.searchParams.get("definition_id");
      const rows = definitionId
        ? state.charges.filter(
            (charge) => String(charge.definition_id) === definitionId,
          )
        : state.charges;
      const start = (pageNumber - 1) * pageSize;
      return fulfill(route, {
        items: rows.slice(start, start + pageSize),
        total: rows.length,
        page: pageNumber,
        page_size: pageSize,
      });
    }
    if (
      method === "POST" &&
      /^\/charges\/assignments\/[^/]+\/acknowledge$/.test(path)
    ) {
      const assignmentId = path.split("/")[3];
      state.mutations.push("workspace.charge.acknowledge");
      const charge = state.charges.find(
        (item) => String(item.assignment_id) === assignmentId,
      );
      const cadence = String(payload.cadence || "monthly");
      if (charge) {
        charge.acknowledged_cadence = cadence;
        charge.acknowledged_at = NOW;
        if (cadence !== charge.recurrence) {
          charge.balance = "36000.00";
          charge.amount = "36000.00";
        }
      }
      return fulfill(route, {
        id: "acknowledgement-1",
        charge_assignment_id: assignmentId,
        party_id: PARTY_ID,
        cadence,
        baseline_cadence: String(charge?.recurrence || "monthly"),
        note: payload.note ?? null,
        acknowledged_at: NOW,
      });
    }

    if (method === "GET" && path === `${placePrefix}/leases`) {
      return fulfill(route, {
        items: [state.lease],
        total: 1,
      });
    }
    if (
      method === "POST" &&
      new RegExp(`^${placePrefix}/leases/[^/]+/accept$`).test(path)
    ) {
      state.mutations.push("workspace.lease.accept");
      state.lastAcceptPayload = payload;
      state.lease = { ...state.lease, accepted_at: NOW };
      const choices = Array.isArray(payload.charge_lines)
        ? (payload.charge_lines as Json[])
        : [];
      const leaseLines = Array.isArray(state.lease.charge_lines)
        ? (state.lease.charge_lines as Json[])
        : [];
      for (const choice of choices) {
        const line = leaseLines.find((item) => item.id === choice.line_id);
        if (line) line.accepted_recurrence = choice.cadence;
      }
      return fulfill(route, state.lease);
    }
    if (
      method === "POST" &&
      new RegExp(`^${placePrefix}/leases/[^/]+/activate$`).test(path)
    ) {
      state.mutations.push("workspace.lease.activate");
      state.lease = {
        ...state.lease,
        status: "active",
        signed_at: NOW,
      };
      return fulfill(route, state.lease);
    }
    if (
      method === "POST" &&
      new RegExp(
        `^${placePrefix}/leases/[^/]+/documents/[^/]+/acknowledge$`,
      ).test(path)
    ) {
      const documentId = path.split("/").at(-2) || "";
      state.mutations.push("workspace.lease.document.acknowledge");
      const documents = Array.isArray(state.lease.documents)
        ? (state.lease.documents as Json[])
        : [];
      const document = documents.find((item) => item.id === documentId);
      if (document) document.acknowledged_at = NOW;
      return fulfill(route, {
        document_id: documentId,
        acknowledged_at: NOW,
      });
    }

    if (method === "GET" && path === `${placePrefix}/members`) {
      return fulfill(route, state.members);
    }
    if (method === "POST" && path === `${placePrefix}/members`) {
      state.mutations.push("workspace.member.add");
      const memberParty = makeParty(
        `party-member-${state.members.length + 1}`,
        String(payload.display_name || "Household member"),
        String(payload.email || "member@example.test"),
      );
      const relationship = makeRelationship(
        `relationship-member-${state.members.length + 1}`,
        memberParty,
        String(payload.role || "household_member"),
      );
      state.members.push(relationship);
      return fulfill(route, relationship);
    }
    if (
      method === "DELETE" &&
      new RegExp(`^${placePrefix}/members/[^/]+$`).test(path)
    ) {
      const memberId = path.split("/").at(-1);
      state.mutations.push("workspace.member.remove");
      state.members = state.members.filter((member) => member.id !== memberId);
      return fulfill(route, null);
    }

    if (method === "GET" && path === `${placePrefix}/documents`) {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 50);
      return fulfill(route, paginated(state.documents, pageNumber, pageSize));
    }
    if (
      method === "POST" &&
      new RegExp(`^${placePrefix}/documents/[^/]+/acknowledge$`).test(path)
    ) {
      const documentId = path.split("/").at(-2) || "";
      state.mutations.push("workspace.document.acknowledge");
      const document = state.documents.find(
        (item) => item.id === documentId,
      );
      if (document) {
        document.acknowledged = true;
        document.acknowledged_at = NOW;
      }
      return fulfill(route, {
        document_id: documentId,
        acknowledged_at: NOW,
      });
    }

    if (method === "GET" && path === "/workspace/visit-authorizations") {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 100);
      const placeId = url.searchParams.get("destination_place_id");
      const rows = placeId
        ? state.invitations.filter(
            (invitation) =>
              String(invitation.destination_place_id) === placeId,
          )
        : state.invitations;
      return fulfill(route, paginated(rows, pageNumber, pageSize));
    }
    if (method === "POST" && path === "/workspace/visit-authorizations") {
      state.mutations.push("workspace.invitation.create");
      const code = `VIS-${9100 + state.invitations.length}`;
      const guests = Array.isArray(payload.guests)
        ? (payload.guests as Json[])
        : [];
      const created = {
        id: `invitation-ada-${state.invitations.length + 1}`,
        created_by_user_id: USER_ID,
        host_party_id: PARTY_ID,
        site_id: SITE_ID,
        destination_place_id: PLACE_ID,
        code,
        qr_code_url: null,
        status: "ready",
        display_status: "ready",
        valid_from: String(payload.valid_from || NOW),
        valid_to: String(payload.valid_to || NOW),
        max_uses: Number(payload.max_uses || 1),
        uses_count: 0,
        purpose: payload.purpose ?? null,
        additional_information: null,
        requested_at: NOW,
        decided_at: null,
        host_party: { display_name: PARTY_NAME },
        destination_place: {
          id: PLACE_ID,
          name: PLACE_NAME,
          kind: "unit",
          address: ADDRESS,
        },
        guests: guests.map((guest, index) => ({
          id: `guest-created-${state.invitations.length + 1}-${index + 1}`,
          display_name_snapshot: String(guest.display_name || "Visitor"),
          email_snapshot: guest.email ?? null,
          phone_snapshot: guest.phone ?? null,
          suffix: String(index + 1).padStart(3, "0"),
          state: "not_checked_in",
          has_checked_in: false,
        })),
      };
      state.invitations.unshift(created);
      return fulfill(route, created);
    }
    const invitationDetailMatch = path.match(
      /^\/workspace\/visit-authorizations\/([^/]+)$/,
    );
    if (invitationDetailMatch && method === "GET") {
      const invitation = state.invitations.find(
        (item) => item.id === invitationDetailMatch[1],
      );
      return invitation
        ? fulfill(route, invitation)
        : fulfill(route, { detail: "Invitation not found" }, 404);
    }
    if (invitationDetailMatch && method === "PATCH") {
      const invitation = state.invitations.find(
        (item) => item.id === invitationDetailMatch[1],
      );
      if (!invitation) return fulfill(route, null, 404);
      state.mutations.push("workspace.invitation.update");
      Object.assign(invitation, payload);
      return fulfill(route, invitation);
    }
    const invitationActionMatch = path.match(
      /^\/workspace\/visit-authorizations\/([^/]+)\/(cancel|revoke)$/,
    );
    if (invitationActionMatch && method === "POST") {
      const invitation = state.invitations.find(
        (item) => item.id === invitationActionMatch[1],
      );
      if (!invitation) return fulfill(route, null, 404);
      state.mutations.push(
        `workspace.invitation.${invitationActionMatch[2]}`,
      );
      invitation.status =
        invitationActionMatch[2] === "cancel" ? "cancelled" : "revoked";
      invitation.display_status = invitation.status;
      return fulfill(route, invitation);
    }
    const invitationEventsMatch = path.match(
      /^\/workspace\/visit-authorizations\/([^/]+)\/checkpoint-events$/,
    );
    if (invitationEventsMatch && method === "GET") {
      const invitation = state.invitations.find(
        (item) => item.id === invitationEventsMatch[1],
      );
      const code = String(invitation?.code || "");
      const events = state.movements
        .filter((movement) => movement.invitation_code === code)
        .map((movement) => ({
          id: `event-${movement.id}`,
          organization_id: ORGANIZATION_ID,
          visit_authorization_id: invitationEventsMatch[1],
          visit_session_id: "visit-session-1",
          visit_guest_id: "guest-maya",
          checkpoint_presence_id: null,
          place_id: PLACE_ID,
          person_name: movement.person_name,
          place_name: PLACE_NAME,
          gate_name: movement.gate_name,
          gate_id: "gate-main",
          lane_id: null,
          direction: movement.direction,
          outcome: movement.outcome,
          reason_code: movement.reason_code,
          idempotency_key: `key-${movement.id}`,
          scanned_by_admin_id: null,
          occurred_at: movement.occurred_at,
          created_at: movement.occurred_at,
        }));
      return fulfill(route, paginated(events, 1, 100));
    }
    const invitationCredentialsMatch = path.match(
      /^\/workspace\/visit-authorizations\/([^/]+)\/credentials$/,
    );
    if (invitationCredentialsMatch && method === "GET") {
      const invitation = state.invitations.find(
        (item) => item.id === invitationCredentialsMatch[1],
      );
      const guests = Array.isArray(invitation?.guests)
        ? (invitation?.guests as Json[])
        : [];
      return fulfill(
        route,
        guests.map((guest) => ({
          guest_id: guest.id,
          display_name: guest.display_name_snapshot,
          suffix: guest.suffix,
          credential_type: "invitation_qr",
          credential: `${invitation?.code}-${guest.suffix}`,
        })),
      );
    }

    const forumPrefix = `/workspace/places/${PLACE_ID}/forum`;
    if (method === "GET" && path === `${forumPrefix}/context`) {
      return fulfill(route, {
        site_id: SITE_ID,
        site_name: SITE_NAME,
        user_id: USER_ID,
        is_admin: true,
        can_manage_categories: true,
        can_moderate_topics: true,
        can_delete_topics: true,
        can_moderate_posts: true,
        can_review_reports: true,
        categories: state.forumCategories,
      });
    }
    if (method === "GET" && path === `${forumPrefix}/topics`) {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      const categoryId = url.searchParams.get("category_id");
      const search = url.searchParams.get("search")?.toLowerCase() || "";
      const rows = state.forumTopics.filter(
        (topic) =>
          (!categoryId || topic.category_id === categoryId) &&
          (!search ||
            `${topic.title} ${topic.author_name}`
              .toLowerCase()
              .includes(search)),
      );
      return fulfill(route, paginated(rows, pageNumber, pageSize));
    }
    if (method === "POST" && path === `${forumPrefix}/categories`) {
      state.mutations.push("workspace.forum.category.create");
      const category = {
        id: `forum-category-${state.forumCategories.length + 1}`,
        name: String(payload.name || "Category"),
        description: String(payload.description || ""),
        topic_count: 0,
      };
      state.forumCategories.push(category);
      return fulfill(route, { id: category.id });
    }
    if (method === "POST" && path === `${forumPrefix}/topics`) {
      state.mutations.push("workspace.forum.topic.create");
      const category = state.forumCategories.find(
        (item) => item.id === payload.category_id,
      );
      const topic = {
        id: `forum-topic-${state.forumTopics.length + 1}`,
        category_id: String(payload.category_id || ""),
        category_name: String(category?.name || "Neighbours"),
        title: String(payload.title || "New discussion"),
        author_id: USER_ID,
        author_name: PARTY_NAME,
        is_pinned: false,
        is_locked: false,
        posts_count: 1,
        created_at: NOW,
        last_post_at: NOW,
        is_unread: false,
      };
      state.forumTopics.unshift(topic);
      state.forumPosts[topic.id] = [
        {
          id: `forum-post-${topic.id}-1`,
          author_id: USER_ID,
          author_name: PARTY_NAME,
          content: String(payload.content || ""),
          is_deleted: false,
          posted_by_admin: false,
          created_at: NOW,
          edited_at: null,
        },
      ];
      return fulfill(route, { id: topic.id });
    }
    const forumThreadMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/posts$`),
    );
    if (forumThreadMatch && method === "GET") {
      const topic = state.forumTopics.find(
        (item) => item.id === forumThreadMatch[1],
      );
      if (!topic) return fulfill(route, { detail: "Topic not found" }, 404);
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      return fulfill(route, {
        ...paginated(
          state.forumPosts[forumThreadMatch[1]] || [],
          pageNumber,
          pageSize,
        ),
        topic,
      });
    }
    if (forumThreadMatch && method === "POST") {
      state.mutations.push("workspace.forum.reply");
      const topicId = forumThreadMatch[1];
      const posts = state.forumPosts[topicId] || [];
      const post = {
        id: `forum-post-${topicId}-${posts.length + 1}`,
        author_id: USER_ID,
        author_name: PARTY_NAME,
        content: String(payload.content || ""),
        is_deleted: false,
        posted_by_admin: false,
        created_at: NOW,
        edited_at: null,
      };
      state.forumPosts[topicId] = [...posts, post];
      const topic = state.forumTopics.find((item) => item.id === topicId);
      if (topic) {
        topic.posts_count = Number(topic.posts_count) + 1;
        topic.last_post_at = NOW;
      }
      return fulfill(route, { id: post.id });
    }
    const forumTopicMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)$`),
    );
    if (forumTopicMatch && method === "PATCH") {
      state.mutations.push("workspace.forum.topic.edit");
      const topic = state.forumTopics.find(
        (item) => item.id === forumTopicMatch[1],
      );
      if (topic) Object.assign(topic, payload);
      return fulfill(route, { id: forumTopicMatch[1] });
    }
    if (forumTopicMatch && method === "DELETE") {
      state.mutations.push("workspace.forum.topic.delete");
      state.forumTopics = state.forumTopics.filter(
        (item) => item.id !== forumTopicMatch[1],
      );
      return fulfill(route, { id: forumTopicMatch[1] });
    }
    const forumModerationMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/moderation$`),
    );
    if (forumModerationMatch && method === "PATCH") {
      state.mutations.push("workspace.forum.topic.moderate");
      return fulfill(route, { id: forumModerationMatch[1] });
    }
    const forumPostMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/posts/([^/]+)$`),
    );
    if (forumPostMatch && method === "PATCH") {
      state.mutations.push("workspace.forum.post.edit");
      return fulfill(route, { id: forumPostMatch[2] });
    }
    if (forumPostMatch && method === "DELETE") {
      state.mutations.push("workspace.forum.post.delete");
      return fulfill(route, { id: forumPostMatch[2] });
    }
    const forumReportMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/posts/([^/]+)/reports$`),
    );
    if (forumReportMatch && method === "POST") {
      state.mutations.push("workspace.forum.post.report");
      return fulfill(route, { id: "report-1" });
    }
    const forumReadMatch = path.match(
      new RegExp(`^${forumPrefix}/topics/([^/]+)/read/([^/]+)$`),
    );
    if (forumReadMatch && method === "PUT") {
      return fulfill(route, null);
    }

    if (method === "GET" && path === `${placePrefix}/wallet`) {
      return fulfill(route, state.walletSummary);
    }
    if (method === "POST" && path === `${placePrefix}/wallet/top-up`) {
      state.mutations.push("workspace.wallet.top_up");
      const amount = Number(payload.amount || 0);
      const intent = {
        id: `funding-intent-${state.fundingIntents.length + 1}`,
        reference: `WAL-TOPUP-${String(state.fundingIntents.length + 1).padStart(3, "0")}`,
        amount: amount.toFixed(2),
        amount_minor: Math.round(amount * 100),
        currency: "NGN",
        status: "pending",
        gateway: "paystack",
        created_at: NOW,
        verified_at: null,
        failure_reason: null,
      };
      state.fundingIntents.unshift(intent);
      return fulfill(route, {
        reference: intent.reference,
        funding_intent_id: intent.id,
        transaction_id: `transaction-${state.fundingIntents.length}`,
        gateway: "paystack",
        payment: {},
      });
    }
    if (method === "GET" && path === `${placePrefix}/wallet/activity`) {
      const pageNumber = Number(url.searchParams.get("page") || 1);
      const pageSize = Number(url.searchParams.get("page_size") || 20);
      const kind = url.searchParams.get("kind");
      const createdOn = url.searchParams.get("created_on");
      const rows = state.walletActivity.filter(
        (entry) =>
          (!kind || entry.kind === kind) &&
          (!createdOn ||
            String(entry.created_at).slice(0, 10) === createdOn),
      );
      return fulfill(route, paginated(rows, pageNumber, pageSize));
    }
    if (method === "GET" && path === `${placePrefix}/wallet/activity/trend`) {
      return fulfill(route, walletTrend(url));
    }
    if (method === "GET" && path === `${placePrefix}/wallet/funding-intents`) {
      return fulfill(route, {
        items: state.fundingIntents,
        total: state.fundingIntents.length,
      });
    }

    if (method === "GET" && path === "/resident/me") {
      return fulfill(route, {
        id: "resident-ada",
        user: data.user,
        residency: null,
      });
    }
    if (method === "GET" && path === "/user/badge") {
      return fulfill(route, {
        badge_id: "BADGE-ADA-001",
        display_name: PARTY_NAME,
      });
    }
    if (method === "POST" && path === "/user/avatar") {
      state.mutations.push("profile.avatar.upload");
      return fulfill(route, {
        avatar_url: "/files/avatar-ada.png",
      });
    }

    await route.fallback();
  });
}

export async function setupPartyJourney(context: BrowserContext, page: Page) {
  const journey = createPartyJourney();
  const api = await installCanonicalApi(page, journey.options);
  await installPartyJourneyApi(page, journey);
  const tenant = await seedSession(context, journey.options);
  return { ...journey, api, tenant };
}
