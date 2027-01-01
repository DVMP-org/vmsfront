import type { UseCase } from "@/features/context/api";

export interface DomainPlaybookSetupStep {
  /** Server activation milestone that tracks this step's completion. */
  milestone: string;
  /** Module that must be enabled for this step to appear. */
  module: string;
  label: string;
  description: string;
}

export interface DomainPlaybookOperation {
  key: string;
  /** Module that must be enabled for this operation to appear. */
  module: string;
  label: string;
  description: string;
}

export interface DomainPageGuideStepCopy {
  title?: string;
  description?: string;
}

export interface DomainPageGuideOverride {
  title?: string;
  steps?: Record<string, DomainPageGuideStepCopy>;
}

export interface DomainPlaybook {
  label: string;
  summary: string;
  setup: DomainPlaybookSetupStep[];
  /** Day-to-day setup paths that sit beyond the first-value milestones. */
  operations: DomainPlaybookOperation[];
  /** Copy overrides for the module page guides this domain uses. */
  pageGuides: Record<string, DomainPageGuideOverride>;
}

const RESIDENTIAL: DomainPlaybook = {
  label: "Residential",
  summary:
    "Set up your residences, residents, visitor access, charges and maintenance in that order.",
  setup: [
    {
      milestone: "place",
      module: "properties",
      label: "Add residences and units",
      description:
        "Create the buildings and units residents live in. Units hold households, charges and maintenance requests.",
    },
    {
      milestone: "person",
      module: "people",
      label: "Register residents and households",
      description:
        "Invite residents and link each person to their unit so access, billing and announcements reach them.",
    },
    {
      milestone: "access",
      module: "access_control",
      label: "Set up gates and visitor invitations",
      description:
        "Add gates and checkpoints so residents can invite visitors and the Site records movement.",
    },
    {
      milestone: "billing",
      module: "billing",
      label: "Create rent and service charge definitions",
      description:
        "Define the recurring rent, levies and service charges that will be assigned to units and households.",
    },
    {
      milestone: "maintenance",
      module: "maintenance",
      label: "Log the first resident maintenance request",
      description:
        "Report an issue against a unit so the maintenance workflow runs from report to completion.",
    },
  ],
  operations: [
    {
      key: "leases",
      module: "leases",
      label: "Draft leases and occupancy agreements",
      description:
        "Record agreement terms and rent schedules for occupied units.",
    },
    {
      key: "communication",
      module: "communication",
      label: "Publish resident announcements",
      description: "Send notices and updates to households in the Site.",
    },
    {
      key: "documents",
      module: "documents",
      label: "Share Site documents",
      description:
        "Keep agreements, notices and receipts in the Site document library.",
    },
  ],
  pageGuides: {
    properties: {
      title: "Residencies & units",
      steps: {
        overview: {
          title: "Start with the unit directory",
          description:
            "This page lists the buildings and units in this residential Site, with enough detail to see what is already set up.",
        },
        create: {
          title: "Add a residence or unit",
          description:
            "Use the main button in the header to add a building or unit. Give it a name and type so residents, access and billing can attach to it.",
        },
        form: {
          title: "Enter the residence or unit details",
          description:
            "Name the unit, choose its kind and parent location, then add the capacity or location details the Site uses.",
        },
        submit: {
          title: "Save the unit",
          description:
            "Check the details, then select the save button at the bottom of the form. The unit appears in the directory once saved.",
        },
        manage: {
          title: "Work with existing units",
          description:
            "Open a unit to edit its details or review the household, charges and maintenance linked to it.",
        },
      },
    },
    people: {
      title: "Residents & households",
      steps: {
        overview: {
          title: "Start with the resident directory",
          description:
            "Residents, owners and household contacts attached to units in this Site are listed here.",
        },
        create: {
          title: "Add a resident or household member",
          description:
            "Use the main button in the header to register a party. Pick their role and link them to a unit so access and charges follow.",
        },
        form: {
          title: "Enter resident details",
          description:
            "Record the person's contact details, choose their relationship role and pick the unit they belong to.",
        },
        submit: {
          title: "Save the resident relationship",
          description:
            "Review the details, then select the save button at the bottom of the form to add the resident to the unit.",
        },
        manage: {
          title: "Work with existing residents",
          description:
            "Open a resident to update contact details, adjust their household role or review their history.",
        },
      },
    },
    leases: {
      title: "Residential leases",
      steps: {
        overview: {
          title: "Start with occupancy agreements",
          description:
            "Every lease or occupancy agreement for this residential Site is listed here with its parties, term and billing schedule.",
        },
        create: {
          title: "Draft an occupancy agreement",
          description:
            "Use the main button in the header to start an agreement. Choose the unit and resident, then set the term and rent.",
        },
        form: {
          title: "Enter the agreement terms",
          description:
            "Choose the unit and resident, then add the start date, term, rent and any charges the agreement bills.",
        },
        submit: {
          title: "Save the agreement",
          description:
            "Review the terms, then select the save button at the bottom of the form. The agreement stays draft until confirmed.",
        },
        manage: {
          title: "Work with existing agreements",
          description:
            "Open an agreement to review its term, rent plan and parties, or confirm a draft so its charges begin.",
        },
      },
    },
    billing: {
      title: "Rent & service charges",
      steps: {
        overview: {
          title: "Start with charge definitions",
          description:
            "This page holds the reusable rent, levy and service charges for the Site, with the amount, schedule and currency each uses.",
        },
        create: {
          title: "Create a charge definition",
          description:
            "Select Create charge to define a rent or service charge. Once it exists you can assign it to units and households.",
        },
        form: {
          title: "Set the charge amount and schedule",
          description:
            "Name the charge, set its amount, currency and billing cadence, then choose which units or groups it applies to.",
        },
        submit: {
          title: "Save the charge definition",
          description:
            "Review the amount and schedule, then select the save button at the bottom of the form so the charge can be assigned.",
        },
      },
    },
    maintenance: {
      title: "Resident maintenance",
      steps: {
        overview: {
          title: "Start with resident maintenance requests",
          description:
            "Requests reported for units and common areas in this Site are listed here with their status, priority and location.",
        },
        create: {
          title: "Log a resident maintenance request",
          description:
            "Use the main button in the header to record an issue. Choose the unit, add a clear description and set priority.",
        },
        form: {
          title: "Describe the resident issue",
          description:
            "Pick the unit, choose the category, write a clear title and description, and set the priority for the team.",
        },
        submit: {
          title: "Save the maintenance request",
          description:
            "Check the details, then select the save button at the bottom of the form so the request reaches the maintenance queue.",
        },
        manage: {
          title: "Work with existing requests",
          description:
            "Open a request to update its status, add notes or assign it. Filter the list to focus on open work.",
        },
      },
    },
    access_control: {
      title: "Gates & visitor access",
      steps: {
        create: {
          title: "Create a gate or access point",
          description:
            "Use the main button in the header to add a gate. Set how it opens and which residents or visitors it covers.",
        },
        form: {
          title: "Configure the gate",
          description:
            "Name the access point, choose its type and location, and set how it is triggered.",
        },
        submit: {
          title: "Save the gate",
          description:
            "Review the settings, then select the save button at the bottom of the form so visitor invitations can use it.",
        },
      },
    },
    communication: {
      title: "Resident announcements",
      steps: {
        create: {
          title: "Write a resident announcement",
          description:
            "Use the main button in the header to create a message for households, then choose who should receive it.",
        },
        form: {
          title: "Compose the announcement",
          description:
            "Give the announcement a title and body, choose the audience and set when it should be published.",
        },
        submit: {
          title: "Save or publish the announcement",
          description:
            "Review the message, then select the save button at the bottom of the form to store or publish it.",
        },
      },
    },
  },
};

const COMMERCIAL: DomainPlaybook = {
  label: "Commercial",
  summary:
    "Set up spaces, tenants, access, rent and facilities operations in that order.",
  setup: [
    {
      milestone: "place",
      module: "properties",
      label: "Add buildings and commercial spaces",
      description:
        "Create buildings and the offices, shops or leasable spaces tenants occupy.",
    },
    {
      milestone: "person",
      module: "people",
      label: "Register tenants and business contacts",
      description:
        "Add tenant parties and link each business to the spaces it leases so billing and access follow.",
    },
    {
      milestone: "access",
      module: "access_control",
      label: "Set up gates, staff and contractor access",
      description:
        "Configure access points and invitations for employees, visitors and contractors working on Site.",
    },
    {
      milestone: "billing",
      module: "billing",
      label: "Create rent and recovery charge definitions",
      description:
        "Define rent, service charges and recoveries that will be assigned to leased spaces and tenants.",
    },
    {
      milestone: "maintenance",
      module: "maintenance",
      label: "Log the first facilities request",
      description:
        "Report a building-system issue so facilities work orders and contractor handoffs run end to end.",
    },
  ],
  operations: [
    {
      key: "leases",
      module: "leases",
      label: "Draft commercial leases",
      description:
        "Capture lease terms, expiry dates and rent schedules for each tenant space.",
    },
    {
      key: "contractors",
      module: "contractors",
      label: "Register contractors and permits",
      description:
        "Record contractor contacts, permits and access windows before work starts.",
    },
    {
      key: "documents",
      module: "documents",
      label: "Share lease and permit documents",
      description:
        "Store agreements, permits and inspection records in the Site library.",
    },
  ],
  pageGuides: {
    properties: {
      title: "Commercial inventory",
      steps: {
        overview: {
          title: "Start with the commercial inventory",
          description:
            "Offices, shops, retail units, warehouses and conference spaces in this Site are listed here with occupancy and operating state.",
        },
        create: {
          title: "Add a commercial space",
          description:
            "Use the main button in the header to add a leasable space. Give it a name, kind and parent building so tenants can be attached.",
        },
        form: {
          title: "Enter the space details",
          description:
            "Name the space, choose its type and parent location, then add the capacity and leaseable details the Site uses.",
        },
        submit: {
          title: "Save the commercial space",
          description:
            "Check the details, then select the save button at the bottom of the form. The space appears in inventory once saved.",
        },
        manage: {
          title: "Work with existing spaces",
          description:
            "Open a space to edit its details or review its tenant, lease and maintenance history.",
        },
      },
    },
    people: {
      title: "Tenants & parties",
      steps: {
        overview: {
          title: "Start with tenants and parties",
          description:
            "Business tenants, contacts and other parties attached to commercial spaces in this Site are listed here.",
        },
        create: {
          title: "Add a tenant or party",
          description:
            "Use the main button in the header to register a party. Pick their role and link them to the space they occupy.",
        },
        form: {
          title: "Enter tenant details",
          description:
            "Record the business or person's contact details, choose their role and select the space they relate to.",
        },
        submit: {
          title: "Save the tenant relationship",
          description:
            "Review the details, then select the save button at the bottom of the form to add the party to the space.",
        },
        manage: {
          title: "Work with existing tenants",
          description:
            "Open a party to update contact details, adjust their relationship or review their history.",
        },
      },
    },
    leases: {
      title: "Commercial leases",
      steps: {
        overview: {
          title: "Start with the commercial lease register",
          description:
            "Every lease for this Site is listed here with its space, tenant, term and planned charges.",
        },
        create: {
          title: "Draft a commercial lease",
          description:
            "Use the main button in the header to start a lease. Choose the space and tenant, then set the term and rent.",
        },
        form: {
          title: "Enter the lease terms",
          description:
            "Choose the space and tenant, then add the start date, expiry, rent and any recoveries the lease bills.",
        },
        submit: {
          title: "Save the lease",
          description:
            "Review the terms, then select the save button at the bottom of the form. The lease stays draft until confirmed.",
        },
        manage: {
          title: "Work with existing commercial leases",
          description:
            "Open a lease to review its terms, confirm a draft or manage renewals and expiries.",
        },
      },
    },
    billing: {
      title: "Rent & recovery charges",
      steps: {
        overview: {
          title: "Start with commercial charges",
          description:
            "This page holds the reusable rent, service and recovery charges for the Site, with their amounts and schedules.",
        },
        create: {
          title: "Create a charge definition",
          description:
            "Select Create charge to define a rent or recovery charge. Once it exists you can assign it to spaces and tenants.",
        },
        form: {
          title: "Set the charge amount and schedule",
          description:
            "Name the charge, set its amount, currency and billing cadence, then choose which spaces or groups it applies to.",
        },
        submit: {
          title: "Save the charge definition",
          description:
            "Review the amount and schedule, then select the save button at the bottom of the form so the charge can be assigned.",
        },
      },
    },
    maintenance: {
      title: "Facilities & work orders",
      steps: {
        create: {
          title: "Log a facilities request",
          description:
            "Use the main button in the header to record a building issue. Choose the space, describe the fault and set priority.",
        },
        form: {
          title: "Describe the facilities issue",
          description:
            "Pick the space, choose the system or category, write a clear title and description, and set the priority.",
        },
        submit: {
          title: "Save the facilities request",
          description:
            "Check the details, then select the save button at the bottom of the form so the request reaches the facilities queue.",
        },
      },
    },
    access_control: {
      title: "Gates & building access",
      steps: {
        create: {
          title: "Create a gate or access point",
          description:
            "Use the main button in the header to add an access point. Set how it opens and who it applies to.",
        },
        form: {
          title: "Configure the access point",
          description:
            "Name the access point, choose its type and location, and set how it is triggered.",
        },
        submit: {
          title: "Save the access point",
          description:
            "Review the settings, then select the save button at the bottom of the form so visitor and staff invitations can use it.",
        },
      },
    },
  },
};

const MIXED_USE: DomainPlaybook = {
  label: "Mixed use",
  summary:
    "Set up shared spaces, occupants, access, charges and maintenance, then add the facilities and allocations that span domains.",
  setup: [
    {
      milestone: "place",
      module: "properties",
      label: "Add buildings, units, rooms and shared areas",
      description:
        "Create the full mix of spaces in the Site so residential, commercial and hospitality operations share one inventory.",
    },
    {
      milestone: "person",
      module: "people",
      label: "Register residents, tenants and guests",
      description:
        "Add occupants and link each party to the right unit, space or room so access and billing follow.",
    },
    {
      milestone: "access",
      module: "access_control",
      label: "Set up gates and shared access",
      description:
        "Configure gates and invitations once for the whole Site, covering residents, staff and visitors.",
    },
    {
      milestone: "billing",
      module: "billing",
      label: "Create charges and shared expense allocations",
      description:
        "Define the charges that bill spaces and households, then prepare allocations for costs shared across domains.",
    },
    {
      milestone: "maintenance",
      module: "maintenance",
      label: "Log the first cross-domain maintenance request",
      description:
        "Report an issue against a unit, space or shared area so work is routed to the right team.",
    },
  ],
  operations: [
    {
      key: "expense_allocation",
      module: "expense_allocation",
      label: "Allocate shared expenses",
      description:
        "Split consolidated costs across residential, commercial and hospitality areas.",
    },
    {
      key: "shared_facilities",
      module: "shared_facilities",
      label: "Configure shared facilities",
      description:
        "Register bookable and maintainable facilities used by more than one domain.",
    },
    {
      key: "leases",
      module: "leases",
      label: "Draft leases and agreements",
      description:
        "Record residential and commercial terms in one agreement register.",
    },
  ],
  pageGuides: {
    properties: {
      title: "Buildings & spaces",
      steps: {
        overview: {
          title: "Start with the mixed-use property list",
          description:
            "Buildings, residential units, commercial spaces, rooms and shared areas in this Site are listed together.",
        },
        create: {
          title: "Add a building, unit, room or shared area",
          description:
            "Use the main button in the header to add the next Place. Choose its structure kind so operations attach to the right domain.",
        },
        form: {
          title: "Enter the Place details",
          description:
            "Name the Place, choose its kind and parent location, and add the operating details the mixed-use Site uses.",
        },
        submit: {
          title: "Save the Place",
          description:
            "Check the details, then select the save button at the bottom of the form. The Place appears in the directory once saved.",
        },
      },
    },
    people: {
      title: "People & tenancies",
      steps: {
        create: {
          title: "Add an occupant or party",
          description:
            "Use the main button in the header to register a resident, tenant, guest or contact. Pick the role and link them to a Place.",
        },
        form: {
          title: "Enter occupant details",
          description:
            "Record contact details, choose the party's role and pick the unit, space or room they relate to.",
        },
        submit: {
          title: "Save the party relationship",
          description:
            "Review the details, then select the save button at the bottom of the form to add the party to the Place.",
        },
      },
    },
    leases: {
      title: "Leases & agreements",
      steps: {
        overview: {
          title: "Start with the lease register",
          description:
            "Every lease and occupancy agreement for this Site is listed here with its Place, party, term and planned charges.",
        },
        create: {
          title: "Draft an agreement",
          description:
            "Use the main button in the header to start a lease or occupancy agreement for a unit or commercial space.",
        },
        form: {
          title: "Enter the agreement terms",
          description:
            "Choose the Place and party, then set the term, rent and any charges the agreement bills.",
        },
        submit: {
          title: "Save the agreement",
          description:
            "Review the terms, then select the save button at the bottom of the form. The agreement stays draft until confirmed.",
        },
        manage: {
          title: "Work with existing agreements",
          description:
            "Open an agreement to review its term, rent plan and parties, or confirm a draft so its charges begin.",
        },
      },
    },
    billing: {
      title: "Charges & revenue",
      steps: {
        create: {
          title: "Create a charge definition",
          description:
            "Select Create charge to define a charge for residential or commercial spaces. Once it exists you can assign it.",
        },
        form: {
          title: "Set the charge amount and schedule",
          description:
            "Name the charge, set its amount, currency and billing cadence, then choose which Places or groups it applies to.",
        },
        submit: {
          title: "Save the charge definition",
          description:
            "Review the amount and schedule, then select the save button at the bottom of the form so the charge can be assigned.",
        },
      },
    },
    maintenance: {
      title: "Facilities & maintenance",
      steps: {
        create: {
          title: "Log a maintenance request",
          description:
            "Use the main button in the header to record an issue. Choose the space or shared area, describe it and set priority.",
        },
        form: {
          title: "Describe the maintenance issue",
          description:
            "Pick the space, choose the category and domain, write a clear title and description, and set priority.",
        },
        submit: {
          title: "Save the maintenance request",
          description:
            "Check the details, then select the save button at the bottom of the form so the request reaches the right team.",
        },
      },
    },
  },
};

const HOSPITALITY: DomainPlaybook = {
  label: "Hospitality",
  summary:
    "Set up room categories and rooms, bookings and guests, guest access, guest billing, housekeeping and maintenance.",
  setup: [
    {
      milestone: "place",
      module: "properties",
      label: "Create room categories and rooms",
      description:
        "Define the room types this Site sells, then add the sellable rooms and assign each room to a category.",
    },
    {
      milestone: "person",
      module: "reservations",
      label: "Register guests and take the first booking",
      description:
        "Capture a guest and a stay with dates and a room or category so front office, housekeeping and billing have a real arrival.",
    },
    {
      milestone: "access",
      module: "access_control",
      label: "Set up guest access and gate credentials",
      description:
        "Add gates and invitations so guests can enter shared spaces and the Site records movement during their stay.",
    },
    {
      milestone: "billing",
      module: "billing",
      label: "Set up charge definitions for guest folios",
      description:
        "Define room, service and incidental charges so every stay folio can be priced and settled.",
    },
    {
      milestone: "maintenance",
      module: "maintenance",
      label: "Log the first room maintenance request",
      description:
        "Report a room or engineering defect so the room can be blocked, fixed and verified before the next arrival.",
    },
  ],
  operations: [
    {
      key: "housekeeping",
      module: "housekeeping",
      label: "Prepare rooms with housekeeping",
      description:
        "Track room cleanliness, inspection and assignment before every arrival.",
    },
    {
      key: "service_requests",
      module: "service_requests",
      label: "Handle guest service requests",
      description:
        "Review guest requests, assign them and keep the guest updated.",
    },
  ],
  pageGuides: {
    properties: {
      title: "Rooms",
      steps: {
        overview: {
          title: "Start with the room inventory",
          description:
            "Sellable rooms, capacities, rates and operational states for this hospitality Site are listed here.",
        },
        create: {
          title: "Add a room",
          description:
            "Use the main button in the header to add a sellable room. Give it a name, category and capacity so bookings and housekeeping can use it.",
        },
        form: {
          title: "Enter the room details",
          description:
            "Name the room, choose its room category and building, then add capacity, rate and amenity details.",
        },
        submit: {
          title: "Save the room",
          description:
            "Check the details, then select the save button at the bottom of the form. The room becomes available for bookings once saved.",
        },
        manage: {
          title: "Work with existing rooms",
          description:
            "Open a room to edit its details, change its operational state or review housekeeping and maintenance.",
        },
      },
    },
    room_categories: {
      title: "Room categories",
      steps: {
        overview: {
          title: "Start with room categories",
          description:
            "Room categories are the room types this Site sells. Guests book a category and a specific room is assigned later.",
        },
        create: {
          title: "Create a room category",
          description:
            "Select New category to define a room type. Give it a clear name and description so rooms and rates can be grouped under it.",
        },
        form: {
          title: "Name the room category",
          description:
            "Enter the category name and a short description of what the room type includes.",
        },
        submit: {
          title: "Save the room category",
          description:
            "Review the name and description, then select the save button at the bottom of the form so rooms can be assigned to it.",
        },
        manage: {
          title: "Work with existing categories",
          description:
            "Open a category to rename it or update its description and see how many rooms are assigned to it.",
        },
      },
    },
    reservations: {
      title: "Bookings & reservations",
      steps: {
        overview: {
          title: "Start with bookings and reservations",
          description:
            "Bookings and held reservations for the Site are listed here with stay dates, room or category and status.",
        },
        create: {
          title: "Create a booking or reservation",
          description:
            "Use the main button in the header to take a booking or hold a reservation. Pick the guest and stay dates so availability is held.",
        },
        form: {
          title: "Fill in the guest and stay details",
          description:
            "Enter the guest's contact details, choose the arrival and departure dates, and select the room or category and rate.",
        },
        submit: {
          title: "Save the booking or reservation",
          description:
            "Review the guest, dates and room details, then select the save button at the bottom of the panel to confirm the stay.",
        },
        manage: {
          title: "Work with existing stays",
          description:
            "Open a booking or reservation to change dates, assign a room, check a guest in or review its status.",
        },
      },
    },
    guests: {
      title: "Guests",
      steps: {
        overview: {
          title: "Start with the guest register",
          description:
            "People who have stayed or are due to stay at this Site are listed here with their latest stay and contact details.",
        },
        manage: {
          title: "Open a guest snapshot",
          description:
            "Choose a guest to review current stay activity, folio spend, contact details and stay history.",
        },
      },
    },
    billing: {
      title: "Guest billing charges",
      steps: {
        overview: {
          title: "Start with guest charge definitions",
          description:
            "Reusable room, service and incidental charges for the Site are listed here with their amounts and schedules.",
        },
        create: {
          title: "Create a guest charge definition",
          description:
            "Select Create charge to define a room or service charge. Once it exists it can be posted to guest folios.",
        },
        form: {
          title: "Set the guest charge amount and schedule",
          description:
            "Name the charge, set its amount, currency and posting cadence, then choose how it applies to stays.",
        },
        submit: {
          title: "Save the guest charge definition",
          description:
            "Review the amount and schedule, then select the save button at the bottom of the form so folios can use the charge.",
        },
      },
    },
    hospitality_billing: {
      title: "Guest billing",
      steps: {
        overview: {
          title: "Start with guest folios",
          description:
            "Folio balances for current stays are listed here so you can see what is owed and what has been paid.",
        },
        manage: {
          title: "Open a stay folio",
          description:
            "Choose a stay to review charges and payments, post a new charge or settle the balance before check-out.",
        },
      },
    },
    maintenance: {
      title: "Room & engineering maintenance",
      steps: {
        create: {
          title: "Log a room maintenance request",
          description:
            "Use the main button in the header to record a room or equipment defect. Choose the room, describe it and set priority.",
        },
        form: {
          title: "Describe the room or equipment issue",
          description:
            "Pick the room, choose the category, write a clear title and description, and set the priority and availability impact.",
        },
        submit: {
          title: "Save the maintenance request",
          description:
            "Check the details, then select the save button at the bottom of the form so engineering can triage the room.",
        },
      },
    },
    access_control: {
      title: "Guest access",
      steps: {
        create: {
          title: "Create a gate or access point",
          description:
            "Use the main button in the header to add an access point. Set how it opens and which guests or staff it covers.",
        },
        form: {
          title: "Configure the access point",
          description:
            "Name the access point, choose its type and location, and set how it is triggered.",
        },
        submit: {
          title: "Save the access point",
          description:
            "Review the settings, then select the save button at the bottom of the form so guest invitations can use it.",
        },
      },
    },
    housekeeping: {
      title: "Housekeeping readiness",
      steps: {
        overview: {
          title: "Start with housekeeping readiness",
          description:
            "Rooms and their cleaning state are listed here so the team can see what needs attention before the next arrival.",
        },
        manage: {
          title: "Update a room's readiness",
          description:
            "Open a room to mark it clean, dirty or out of order and record the housekeeping assignment before the next arrival.",
        },
      },
    },
  },
};

export const DOMAIN_PLAYBOOKS: Record<UseCase, DomainPlaybook> = {
  residential: RESIDENTIAL,
  commercial: COMMERCIAL,
  mixed_use: MIXED_USE,
  hospitality: HOSPITALITY,
};

export function domainPlaybook(
  useCase: UseCase | string | null | undefined,
): DomainPlaybook | null {
  if (!useCase) return null;
  return DOMAIN_PLAYBOOKS[useCase as UseCase] ?? null;
}

export function pageGuideOverride(
  useCase: UseCase | string | null | undefined,
  guideId: string,
): DomainPageGuideOverride | null {
  return domainPlaybook(useCase)?.pageGuides[guideId] ?? null;
}
