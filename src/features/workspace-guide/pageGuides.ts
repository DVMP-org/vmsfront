import type { UseCase } from "@/features/context/api";

import { pageGuideOverride } from "./domainPlaybooks";

export interface PageGuideStep {
  key: string;
  title: string;
  description: string;
  /** Value of `data-guide-target` on the real page element to spotlight. */
  target: string;
  /**
   * Real control to click when the user presses Next, so a guide step can open
   * the create drawer or modal before the next step explains the form.
   */
  activate?: string;
}

export interface PageGuideSpec {
  /** Stable preference key segment for this page guide. */
  id: string;
  /** Module whose navigation entry owns this page. */
  module: string;
  title: string;
  /** Admin paths this guide is written for; the first is the module's entry. */
  paths: string[];
  /** Domains this guide is written for; omitted means every domain. */
  domains?: UseCase[];
  steps: PageGuideStep[];
}

export interface PageGuideLookupContext {
  useCase?: UseCase | null;
  modules?: readonly string[] | null;
}

const CREATE_FORM_DESCRIPTION =
  "The create panel is open. Complete the fields shown here, including any required details, then continue when the record is ready to save.";
const CREATE_SUBMIT_DESCRIPTION =
  "Check the details you entered, then select the form's main save button to finish. Cancel or Close leaves nothing saved.";

function createFlowSteps({
  target = "page:primary-action",
  createTitle,
  createDescription,
  formTitle = "Fill in the create form",
  formDescription = CREATE_FORM_DESCRIPTION,
  submitTitle = "Save the new record",
  submitDescription = CREATE_SUBMIT_DESCRIPTION,
}: {
  target?: string;
  createTitle: string;
  createDescription: string;
  formTitle?: string;
  formDescription?: string;
  submitTitle?: string;
  submitDescription?: string;
}): PageGuideStep[] {
  return [
    {
      key: "create",
      title: createTitle,
      description: createDescription,
      target,
      activate: target,
    },
    {
      key: "form",
      title: formTitle,
      description: formDescription,
      target: "overlay:form",
    },
    {
      key: "submit",
      title: submitTitle,
      description: submitDescription,
      target: "overlay:submit",
      activate: "overlay:close",
    },
  ];
}

/**
 * The on-page guide for each module's working page. Steps point at the real
 * header, primary action and content anchors so the guide teaches the page
 * while the user is on it. Copy stays true across domain variants that share
 * a module.
 */
export const PAGE_GUIDES: PageGuideSpec[] = [
  {
    id: "properties",
    module: "properties",
    title: "Properties",
    paths: [
      "/admin/places",
      "/admin/residential/units",
      "/admin/commercial/inventory",
      "/admin/hospitality/rooms",
    ],
    steps: [
      {
        key: "overview",
        title: "Start with the property list",
        description:
          "This page lists every building, unit, room or space in this Site, with enough detail to see what is already set up.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Add a new property",
        createDescription:
          "Use the main button in the header to create the next Place, unit or room. Give it a name and type so people, access and billing can attach to it.",
      }),
      {
        key: "manage",
        title: "Work with existing properties",
        description:
          "Open a row to edit its details or review what is linked to it. Search and filters narrow long lists when the Site grows.",
        target: "page:content",
      },
    ],
  },
  {
    id: "people",
    module: "people",
    title: "People",
    paths: [
      "/admin/people",
      "/admin/residential/occupancies",
      "/admin/commercial/tenants",
    ],
    steps: [
      {
        key: "overview",
        title: "Start with the people list",
        description:
          "Every resident, tenant, owner, guest and staff member linked to this Site is listed here with their Place and contact details.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Add a new person",
        createDescription:
          "Use the main button in the header to register a party. Pick their role and link them to a Place so access and charges follow.",
      }),
      {
        key: "manage",
        title: "Work with existing people",
        description:
          "Open a person to update contact details, adjust their relationships or review their history. Search finds someone quickly.",
        target: "page:content",
      },
    ],
  },
  {
    id: "leases",
    module: "leases",
    title: "Leases",
    paths: ["/admin/leases", "/admin/residential/leases"],
    steps: [
      {
        key: "overview",
        title: "Start with lease agreements",
        description:
          "Every lease for this Site is listed here with its parties, term and billing schedule.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Draft a lease",
        createDescription:
          "Use the main button in the header to start a new agreement. Choose the Place and party, then set the term and rent.",
      }),
      {
        key: "manage",
        title: "Work with existing leases",
        description:
          "Open a lease to review its terms, change dates or see the charges it bills.",
        target: "page:content",
      },
    ],
  },
  {
    id: "billing",
    module: "billing",
    title: "Billing",
    paths: ["/admin/charges"],
    steps: [
      {
        key: "overview",
        title: "Start with charge definitions",
        description:
          "This page holds the reusable charges for the Site. Each definition sets the amount, schedule and currency used when charging Places and payers.",
        target: "page:header",
      },
      ...createFlowSteps({
        target: "billing:create",
        createTitle: "Create a charge",
        createDescription:
          "Select Create charge to define a new amount and schedule. Once it exists you can assign it to Places or groups.",
      }),
      {
        key: "manage",
        title: "Work with existing charges",
        description:
          "Open a definition to edit its amount or schedule and review its assignments. Billed schedules in the header show what has been invoiced.",
        target: "page:content",
      },
    ],
  },
  {
    id: "hospitality_billing",
    module: "billing",
    title: "Guest billing",
    domains: ["hospitality"],
    paths: ["/admin/hospitality/billing"],
    steps: [
      {
        key: "overview",
        title: "Start with guest billing",
        description:
          "Folio balances for current stays are listed here so you can see what is owed and what has been paid.",
        target: "page:header",
      },
      {
        key: "manage",
        title: "Open a stay folio",
        description:
          "Choose a stay to review its charges and payments, post a new charge or settle the balance before check-out.",
        target: "page:content",
      },
    ],
  },
  {
    id: "maintenance",
    module: "maintenance",
    title: "Maintenance",
    paths: [
      "/admin/mixed-use/maintenance",
      "/admin/residential/maintenance",
      "/admin/commercial/maintenance",
      "/admin/hospitality/maintenance",
    ],
    steps: [
      {
        key: "overview",
        title: "Start with maintenance requests",
        description:
          "Requests reported for this Site are listed here with their status, priority and the Place they belong to.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Log a new request",
        createDescription:
          "Use the main button in the header to record an issue. Choose the Place, add a clear description and set priority so the team can pick it up.",
      }),
      {
        key: "manage",
        title: "Work with existing requests",
        description:
          "Open a request to update its status, add notes or assign it. Filter the list to see what is still open.",
        target: "page:content",
      },
    ],
  },
  {
    id: "access_control",
    module: "access_control",
    title: "Access control",
    paths: ["/admin/gates"],
    steps: [
      {
        key: "overview",
        title: "Start with gates and access",
        description:
          "Gates and access points for this Site are listed here with how they are triggered and whether they are active.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Create a gate",
        createDescription:
          "Use the main button in the header to add an access point. Set how it opens and who it applies to.",
      }),
      {
        key: "manage",
        title: "Work with existing access",
        description:
          "Open a gate to change its settings. Visitor invitations and movement history live alongside it under Access.",
        target: "page:content",
      },
    ],
  },
  {
    id: "commercial_access",
    module: "access_control",
    title: "Employee access",
    domains: ["commercial"],
    paths: ["/admin/commercial/access"],
    steps: [
      {
        key: "overview",
        title: "Start with employee access",
        description:
          "Employees and their access roles for this Site are listed here, with the state of each invitation or pass.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Assign employee access",
        createDescription:
          "Use Assign access to give a staff member time-bound access. Choose their role, the spaces they may enter and when access starts and ends.",
        formTitle: "Choose the employee and access window",
        formDescription:
          "Pick the employee party, set their role and spaces, then add the access period and any conditions.",
        submitTitle: "Save employee access",
        submitDescription:
          "Review the assignment, then select the save button at the bottom of the dialog so the employee can use their access.",
      }),
      {
        key: "manage",
        title: "Work with existing employees",
        description:
          "Open a row to adjust a role, resend an invitation or revoke access.",
        target: "page:content",
      },
    ],
  },
  {
    id: "contractors",
    module: "contractors",
    title: "Contractors",
    paths: ["/admin/contractors"],
    steps: [
      {
        key: "overview",
        title: "Start with the contractor directory",
        description:
          "Contractors who work across this Site are listed here with their trade, contact details and status.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Register a contractor",
        createDescription:
          "Use the main button in the header to add a contractor. Record their trade and contact details so work can be assigned to them.",
      }),
      {
        key: "manage",
        title: "Work with existing contractors",
        description:
          "Open a contractor to update their details or review their work history.",
        target: "page:content",
      },
    ],
  },
  {
    id: "documents",
    module: "documents",
    title: "Documents",
    paths: ["/admin/documents"],
    steps: [
      {
        key: "overview",
        title: "Start with the document library",
        description:
          "Files shared across this Site are organised here by folder, with the most recent activity first.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Add or upload documents",
        createDescription:
          "Use the main button in the header to upload files, or New folder to create somewhere to organise them.",
      }),
      {
        key: "manage",
        title: "Work with existing documents",
        description:
          "Open a folder or file to view, rename, move or share it. Permissions decide who can see each document.",
        target: "page:content",
      },
    ],
  },
  {
    id: "forum",
    module: "forum",
    title: "Community forum",
    paths: ["/admin/forums"],
    steps: [
      {
        key: "overview",
        title: "Start with the community forum",
        description:
          "Discussions shared with residents and staff are listed here, grouped by category.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Start a discussion",
        createDescription:
          "Use the main button in the header to open a new topic. Pick a category so the right people see it.",
      }),
      {
        key: "manage",
        title: "Work with existing discussions",
        description:
          "Open a conversation to read replies, respond or pin it. Create categories from the side panel to keep topics organised.",
        target: "page:content",
      },
    ],
  },
  {
    id: "expense_allocation",
    module: "expense_allocation",
    title: "Expense allocation",
    domains: ["mixed_use"],
    paths: ["/admin/mixed-use/expenses"],
    steps: [
      {
        key: "overview",
        title: "Start with expense allocation",
        description:
          "Allocations show how shared costs are split across the buildings and spaces in this Site.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Create a new allocation",
        createDescription:
          "Use the main button in the header to add an allocation. Choose the expense, the spaces it covers and how it is split.",
      }),
      {
        key: "manage",
        title: "Work with existing allocations",
        description:
          "Open an allocation to adjust its split or review what each space has been charged.",
        target: "page:content",
      },
    ],
  },
  {
    id: "shared_facilities",
    module: "shared_facilities",
    title: "Shared facilities",
    domains: ["mixed_use"],
    paths: ["/admin/mixed-use/facilities"],
    steps: [
      {
        key: "overview",
        title: "Start with shared facilities",
        description:
          "Shared spaces like courts, pools and function rooms are listed here with their availability and booking rules.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Add a facility",
        createDescription:
          "Use the main button in the header to register a facility. Set where it is, when it is open and how it can be booked.",
      }),
      {
        key: "manage",
        title: "Work with existing facilities",
        description:
          "Open a facility to change its rules or see bookings, and to enable or pause bookings.",
        target: "page:content",
      },
    ],
  },
  {
    id: "reservations",
    module: "reservations",
    title: "Bookings",
    domains: ["hospitality", "mixed_use"],
    paths: ["/admin/bookings", "/admin/reservations"],
    steps: [
      {
        key: "overview",
        title: "Start with bookings",
        description:
          "Upcoming bookings and reservations for the Site are listed here with their stay dates and status.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Create a booking",
        createDescription:
          "Use the main button in the header to add a booking. Pick the guest and dates so availability is held.",
      }),
      {
        key: "manage",
        title: "Work with existing bookings",
        description:
          "Open a booking to change dates, check a guest in or review its status.",
        target: "page:content",
      },
    ],
  },
  {
    id: "housekeeping",
    module: "housekeeping",
    title: "Housekeeping",
    domains: ["hospitality", "mixed_use"],
    paths: ["/admin/hospitality/housekeeping"],
    steps: [
      {
        key: "overview",
        title: "Start with housekeeping",
        description:
          "Rooms and their cleaning state are listed here so the team can see what needs attention.",
        target: "page:header",
      },
      {
        key: "manage",
        title: "Update a room",
        description:
          "Open a room to mark it clean, dirty or out of order before the next arrival.",
        target: "page:content",
      },
    ],
  },
  {
    id: "service_requests",
    module: "service_requests",
    title: "Guest service requests",
    domains: ["hospitality"],
    paths: ["/admin/hospitality/service-requests"],
    steps: [
      {
        key: "overview",
        title: "Start with service requests",
        description:
          "Requests raised by guests are listed here with the room, stay and current status.",
        target: "page:header",
      },
      {
        key: "manage",
        title: "Action a request",
        description:
          "Open a request to accept it, update its status or add a note for the guest.",
        target: "page:content",
      },
    ],
  },
  {
    id: "communication",
    module: "communication",
    title: "Announcements",
    domains: ["residential"],
    paths: ["/admin/residential/announcements"],
    steps: [
      {
        key: "overview",
        title: "Start with announcements",
        description:
          "Announcements sent to residents of this Site are listed here with when they were published.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Write an announcement",
        createDescription:
          "Use the main button in the header to create a message. Give it a title and body, then publish it to the audience.",
      }),
      {
        key: "manage",
        title: "Work with existing announcements",
        description:
          "Open an announcement to edit, resend or archive it.",
        target: "page:content",
      },
    ],
  },
  {
    id: "room_categories",
    module: "properties",
    title: "Room categories",
    domains: ["hospitality"],
    paths: ["/admin/hospitality/room-categories"],
    steps: [
      {
        key: "overview",
        title: "Start with room categories",
        description:
          "Room categories are the room types this Site sells. Guests book a category and a specific room is assigned later.",
        target: "page:header",
      },
      ...createFlowSteps({
        createTitle: "Create a room category",
        createDescription:
          "Use New category to define a room type. Give it a clear name and description so rooms and rates can be grouped under it.",
      }),
      {
        key: "manage",
        title: "Work with existing categories",
        description:
          "Open a category to rename it or update its description and see how many rooms are assigned to it.",
        target: "page:content",
      },
    ],
  },
  {
    id: "guests",
    module: "reservations",
    title: "Guests",
    domains: ["hospitality"],
    paths: ["/admin/hospitality/guests"],
    steps: [
      {
        key: "overview",
        title: "Start with the guest register",
        description:
          "People who have stayed or are due to stay at this Site are listed here with their latest stay and contact details.",
        target: "page:header",
      },
      {
        key: "manage",
        title: "Open a guest snapshot",
        description:
          "Choose a guest to review current stay activity, folio spend, contact details and stay history.",
        target: "page:content",
      },
    ],
  },
];

const GUIDE_BY_PATH = new Map<string, PageGuideSpec>();
for (const guide of PAGE_GUIDES) {
  for (const path of guide.paths) {
    GUIDE_BY_PATH.set(guidePathname(path), guide);
  }
}

/** Normalized pathname for matching a destination against guide routes. */
export function guidePathname(href: string | null | undefined): string {
  if (!href) return "";
  let path = href;
  try {
    path = new URL(href, "http://vms.local").pathname;
  } catch {
    path = href.split(/[?#]/)[0] ?? "";
  }
  const trimmed = path.replace(/\/+$/, "");
  return trimmed || "/";
}

function resolveDomainCopy(
  guide: PageGuideSpec,
  useCase: PageGuideLookupContext["useCase"],
): PageGuideSpec {
  const override = pageGuideOverride(useCase, guide.id);
  if (!override) return guide;
  return {
    ...guide,
    title: override.title ?? guide.title,
    steps: guide.steps.map((step) => {
      const copy = override.steps?.[step.key];
      return copy
        ? {
            ...step,
            title: copy.title ?? step.title,
            description: copy.description ?? step.description,
          }
        : step;
    }),
  };
}

export function pageGuideForPath(
  href: string | null | undefined,
  context?: PageGuideLookupContext,
): PageGuideSpec | null {
  const path = guidePathname(href);
  if (!path) return null;
  const guide = GUIDE_BY_PATH.get(path);
  if (!guide) return null;
  if (
    context?.useCase &&
    guide.domains &&
    !guide.domains.includes(context.useCase)
  ) {
    return null;
  }
  if (
    context?.modules !== undefined &&
    context.modules !== null &&
    !context.modules.includes(guide.module)
  ) {
    return null;
  }
  return resolveDomainCopy(guide, context?.useCase);
}
