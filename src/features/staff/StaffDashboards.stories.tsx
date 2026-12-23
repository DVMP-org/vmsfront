import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { playStorySmoke } from "@/components/ui/storybook-play";
import type { Passage } from "@/features/checkpoints/api";
import type { SiteEmployeeRole } from "@/features/employees/api";
import type { MaintenanceRequest } from "@/features/maintenance/api";

import type { StaffContext } from "./api";
import { StaffSidebar } from "./StaffSidebar";
import { StaffWorkspaceDashboard } from "./SiteStaffWorkspace";

const storySite = {
  id: "site-harbour",
  organization_id: "org-harbour",
  parent_site_id: null,
  name: "Harbour Court",
  slug: "harbour-court",
  use_case: "mixed_use",
  description: "Waterfront operations",
  address: "19 Marina Road, Lagos",
  timezone: "Africa/Lagos",
  is_active: true,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
} as unknown as StaffContext["site"];

const securityPermissions = [
  "visitors.list",
  "visitors.show",
  "visit_authorizations.list",
  "visit_authorizations.show",
  "checkpoint_events.list",
  "checkpoint_events.show",
  "checkpoint_events.record",
];

const maintenancePermissions = [
  "maintenance_work.list",
  "maintenance_work.show",
  "maintenance_work.update",
  "maintenance_work.resolve",
];

const securityOfficerRole: SiteEmployeeRole = {
  id: "role-employee-security",
  name: "Security officer",
  code: "security_officer",
  audience: "employee",
  domain: "security",
  maintenance_categories: [],
  permissions: securityPermissions,
};

const securitySupervisorRole: SiteEmployeeRole = {
  id: "role-employee-security-supervisor",
  name: "Security supervisor",
  code: "security_supervisor",
  audience: "employee",
  domain: "security",
  maintenance_categories: [],
  permissions: [...securityPermissions, "checkpoint_events.override"],
};

const cleanerRole: SiteEmployeeRole = {
  id: "role-employee-cleaner",
  name: "Cleaner",
  code: "cleaner",
  audience: "employee",
  domain: "cleaning",
  maintenance_categories: ["cleaning", "housekeeping", "common_area"],
  permissions: maintenancePermissions,
};

const maintenanceTechnicianRole: SiteEmployeeRole = {
  id: "role-employee-maintenance",
  name: "Maintenance technician",
  code: "maintenance_technician",
  audience: "employee",
  domain: "maintenance",
  maintenance_categories: [
    "appliance",
    "building_system",
    "cleaning",
    "commercial",
    "common_area",
    "electrical",
    "elevator",
    "engineering",
    "equipment",
    "fit_out",
    "guest_defect",
    "hospitality",
    "housekeeping",
    "hvac",
    "other",
    "pest_control",
    "plumbing",
    "preventive",
    "residential",
    "room_defect",
    "safety",
    "security",
    "shared_infrastructure",
    "structure",
  ],
  permissions: maintenancePermissions,
};

const electricianRole: SiteEmployeeRole = {
  id: "role-employee-electrician",
  name: "Electrician",
  code: "electrician",
  audience: "employee",
  domain: "maintenance",
  maintenance_categories: ["electrical"],
  permissions: maintenancePermissions,
};

const plumberRole: SiteEmployeeRole = {
  id: "role-employee-plumber",
  name: "Plumber",
  code: "plumber",
  audience: "employee",
  domain: "maintenance",
  maintenance_categories: ["plumbing"],
  permissions: maintenancePermissions,
};

const hvacTechnicianRole: SiteEmployeeRole = {
  id: "role-employee-hvac",
  name: "HVAC technician",
  code: "hvac_technician",
  audience: "employee",
  domain: "maintenance",
  maintenance_categories: ["hvac"],
  permissions: maintenancePermissions,
};

const conciergeRole: SiteEmployeeRole = {
  id: "role-employee-concierge",
  name: "Concierge",
  code: "concierge",
  audience: "employee",
  domain: "hospitality",
  maintenance_categories: [],
  permissions: ["visitors.list", "visit_authorizations.show"],
};

function contextFor({
  name,
  employeeNumber,
  roles,
  movementLogScope = "assigned_gate",
}: {
  name: string;
  employeeNumber: string;
  roles: SiteEmployeeRole[];
  movementLogScope?: StaffContext["movement_log_scope"];
}): StaffContext {
  const effectivePermissions = Array.from(
    new Set(roles.flatMap((role) => role.permissions)),
  );
  const maintenanceCategories = Array.from(
    new Set(roles.flatMap((role) => role.maintenance_categories)),
  );
  const sections: StaffContext["sections"] = [];
  if (effectivePermissions.includes("maintenance_work.list")) {
    sections.push("maintenance");
  }
  if (effectivePermissions.includes("checkpoint_events.record")) {
    sections.push("checkpoints");
  }
  sections.sort();
  return {
    site: storySite,
    employee_id: "employee-e2e",
    employee_name: name,
    employee_number: employeeNumber,
    status: "active",
    roles,
    effective_permissions: effectivePermissions,
    maintenance_categories: maintenanceCategories,
    sections,
    movement_log_scope: movementLogScope,
  };
}

function workOrder({
  id,
  category,
  title,
  description,
  status = "assigned",
}: {
  id: string;
  category: string;
  title: string;
  description: string;
  status?: MaintenanceRequest["status"];
}): MaintenanceRequest {
  return {
    id,
    site_id: "site-harbour",
    place: { id: "place-e2e", name: "Harbour Court · Block A" },
    domain: "mixed_use",
    request_type: "request",
    category,
    title,
    description,
    priority: "high",
    status,
    assigned_to_employee: {
      id: "employee-e2e",
      user_id: "user-employee-e2e",
      display_name: "Gate Guard",
      email: "guard@example.test",
      avatar_url: null,
      employee_number: "SEC-001",
    },
    reported_by: null,
    created_by_site_admin: null,
    contractor: null,
    approval_status: "not_required",
    scheduled_for: null,
    due_at: "2026-12-21T09:00:00Z",
    resolved_at: null,
    closed_at: null,
    resolution_notes: null,
    cost_estimate: null,
    actual_cost: null,
    currency: "NGN",
    requires_access_authorization: false,
    affects_room_availability: false,
    expense_allocation_required: false,
    created_at: "2026-12-20T09:00:00Z",
    updated_at: "2026-12-20T09:00:00Z",
    attachment_count: 0,
    attachment_thumbnail: null,
    activities: [],
  };
}

const electricalWork = workOrder({
  id: "maintenance-electrical",
  category: "electrical",
  title: "Corridor light failure",
  description: "The second-floor corridor light is not working.",
});

const plumbingWork = workOrder({
  id: "maintenance-plumbing",
  category: "plumbing",
  title: "Leaking riser valve",
  description: "Water is dripping from the riser valve in Block A.",
  status: "in_progress",
});

const hvacWork = workOrder({
  id: "maintenance-hvac",
  category: "hvac",
  title: "Lobby air handler fault",
  description: "The lobby air handler is not maintaining the set temperature.",
});

const cleaningWork = workOrder({
  id: "maintenance-cleaning",
  category: "cleaning",
  title: "Stairwell deep clean",
  description: "Deep clean the stairwell and landings before the weekend.",
});

const securityMovements = [
  {
    id: "movement-employee-1",
    subject_type: "site_employee",
    subject_site_employee_id: "employee-e2e",
    person_name: "Gate Guard",
    gate_id: "gate-e2e",
    gate_name: "Main Gate",
    direction: "entry",
    outcome: "allowed",
    reason_code: "authorization_valid",
    credential_type: "badge_qr",
    credential_reference: "badge_qr",
    occurred_at: "2026-12-20T08:00:00Z",
  },
  {
    id: "movement-employee-2",
    subject_type: "site_employee",
    subject_site_employee_id: "employee-e2e",
    person_name: "Gate Guard",
    gate_id: "gate-e2e",
    gate_name: "Main Gate",
    direction: "exit",
    outcome: "allowed",
    reason_code: "authorization_valid",
    credential_type: "badge_qr",
    credential_reference: "badge_qr",
    occurred_at: "2026-12-20T16:00:00Z",
  },
] as Passage[];

const allSiteMovements = [
  ...securityMovements,
  {
    id: "movement-visitor-1",
    subject_type: "visitor",
    person_name: "Maya Okafor",
    gate_id: "gate-north",
    gate_name: "North Gate",
    direction: "entry",
    outcome: "allowed",
    reason_code: "authorization_valid",
    credential_type: "invitation_qr",
    credential_reference: "invitation_qr",
    occurred_at: "2026-12-20T12:30:00Z",
  },
] as Passage[];

const STORY_CHECKPOINT_CONTEXT = "undefined:undefined:undefined";

const storyConsoleContext = {
  id: "gate-e2e",
  name: "Main Gate",
  site_id: "site-harbour",
  site_name: "Harbour Court",
  place_id: "place-e2e",
  place_name: "Block A",
  allowed_entry: true,
  allowed_exit: true,
  automatic_direction: true,
  manual_direction_override: false,
  offline_policy: "deny",
  allowed_credential_types: ["badge_qr", "invitation_qr", "permanent_code"],
  policy_version: 1,
  operator_site_employee_id: "employee-e2e",
  operator_name: "Gate Guard",
  can_record: true,
  lanes: [],
};

function QueryStory({
  context,
  maintenance = [],
  movements = [],
  seedConsole = false,
  children,
}: {
  context: StaffContext;
  maintenance?: MaintenanceRequest[];
  movements?: Passage[];
  seedConsole?: boolean;
  children: React.ReactNode;
}) {
  const [client] = useState(() => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    queryClient.setQueryData(["staff", "maintenance", "site-harbour"], {
      items: maintenance,
      total: maintenance.length,
      page: 1,
      page_size: 50,
      total_pages: maintenance.length ? 1 : 0,
    });
    queryClient.setQueryData(
      ["staff", "movement-log", "site-harbour", 1],
      {
        items: movements,
        total: movements.length,
        page: 1,
        page_size: 20,
        total_pages: movements.length ? 1 : 0,
      },
    );
    if (seedConsole) {
      queryClient.setQueryData(
        ["checkpoint-console", STORY_CHECKPOINT_CONTEXT],
        storyConsoleContext,
      );
      queryClient.setQueryData(
        [
          "checkpoint-recent-scans",
          STORY_CHECKPOINT_CONTEXT,
          "gate-e2e",
        ],
        {
          items: movements,
          total: movements.length,
          page: 1,
          page_size: 20,
          total_pages: movements.length ? 1 : 0,
        },
      );
    }
    return queryClient;
  });

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function DashboardFrame({
  context,
  maintenance,
  movements,
}: {
  context: StaffContext;
  maintenance?: MaintenanceRequest[];
  movements?: Passage[];
}) {
  return (
    <QueryStory
      context={context}
      maintenance={maintenance}
      movements={movements}
      seedConsole={context.sections.includes("checkpoints")}
    >
      <div className="min-h-screen bg-[var(--vms-canvas)] text-[var(--vms-ink)] lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="hidden border-r border-[var(--vms-line)] bg-[var(--vms-surface)] lg:block">
          <StaffSidebar context={context} />
        </aside>
        <main
          id="staff-workspace-content"
          className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-7"
        >
          <div className="mx-auto max-w-6xl">
            <StaffWorkspaceDashboard context={context} siteId="site-harbour" />
          </div>
        </main>
      </div>
    </QueryStory>
  );
}

const securityOfficerContext = contextFor({
  name: "Gate Guard",
  employeeNumber: "SEC-001",
  roles: [securityOfficerRole],
});

const securitySupervisorContext = contextFor({
  name: "Ada Okafor",
  employeeNumber: "SEC-010",
  roles: [securitySupervisorRole],
  movementLogScope: "all_site",
});

const maintenanceTechnicianContext = contextFor({
  name: "Tunde Adeyemi",
  employeeNumber: "MNT-001",
  roles: [maintenanceTechnicianRole],
});

const cleanerContext = contextFor({
  name: "Ngozi Eze",
  employeeNumber: "CLN-001",
  roles: [cleanerRole],
});

const electricianContext = contextFor({
  name: "Ada Spark",
  employeeNumber: "ELC-001",
  roles: [electricianRole],
});

const plumberContext = contextFor({
  name: "Bola Water",
  employeeNumber: "PLM-001",
  roles: [plumberRole],
});

const hvacContext = contextFor({
  name: "Chidi Air",
  employeeNumber: "HVAC-001",
  roles: [hvacTechnicianRole],
});

const mixedContext = contextFor({
  name: "Gate Guard",
  employeeNumber: "SEC-001",
  roles: [securityOfficerRole, electricianRole],
});

const genericContext = contextFor({
  name: "Casey Concierge",
  employeeNumber: "CON-001",
  roles: [conciergeRole],
});

const noRolesContext = contextFor({
  name: "New Starter",
  employeeNumber: "STF-001",
  roles: [],
});

const meta = {
  play: playStorySmoke,
  title: "Features/Staff/Staff dashboards",
  component: StaffWorkspaceDashboard,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof StaffWorkspaceDashboard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SecurityOfficerDashboard: Story = {
  name: "Security officer dashboard",
  args: { context: securityOfficerContext, siteId: "site-harbour" },
  render: () => (
    <DashboardFrame
      context={securityOfficerContext}
      movements={securityMovements}
    />
  ),
};

export const SecuritySupervisorDashboard: Story = {
  name: "Security supervisor dashboard",
  args: { context: securitySupervisorContext, siteId: "site-harbour" },
  render: () => (
    <DashboardFrame
      context={securitySupervisorContext}
      movements={allSiteMovements}
    />
  ),
};

export const MaintenanceTechnicianDashboard: Story = {
  name: "Maintenance technician dashboard",
  args: { context: maintenanceTechnicianContext, siteId: "site-harbour" },
  render: () => (
    <DashboardFrame
      context={maintenanceTechnicianContext}
      maintenance={[electricalWork, plumbingWork]}
    />
  ),
};

export const CleanerDashboard: Story = {
  name: "Cleaner dashboard",
  args: { context: cleanerContext, siteId: "site-harbour" },
  render: () => (
    <DashboardFrame context={cleanerContext} maintenance={[cleaningWork]} />
  ),
};

export const ElectricianDashboard: Story = {
  name: "Electrician dashboard",
  args: { context: electricianContext, siteId: "site-harbour" },
  render: () => (
    <DashboardFrame context={electricianContext} maintenance={[electricalWork]} />
  ),
};

export const PlumberDashboard: Story = {
  name: "Plumber dashboard",
  args: { context: plumberContext, siteId: "site-harbour" },
  render: () => (
    <DashboardFrame context={plumberContext} maintenance={[plumbingWork]} />
  ),
};

export const HvacTechnicianDashboard: Story = {
  name: "HVAC technician dashboard",
  args: { context: hvacContext, siteId: "site-harbour" },
  render: () => (
    <DashboardFrame context={hvacContext} maintenance={[hvacWork]} />
  ),
};

export const MixedSecurityMaintenanceDashboard: Story = {
  name: "Mixed security and maintenance dashboard",
  args: { context: mixedContext, siteId: "site-harbour" },
  render: () => (
    <DashboardFrame
      context={mixedContext}
      maintenance={[electricalWork]}
      movements={securityMovements}
    />
  ),
};

export const GenericAccessDashboard: Story = {
  name: "Generic employee access dashboard",
  args: { context: genericContext, siteId: "site-harbour" },
  render: () => <DashboardFrame context={genericContext} />,
};

export const NoRolesDashboard: Story = {
  name: "Employee with no roles dashboard",
  args: { context: noRolesContext, siteId: "site-harbour" },
  render: () => <DashboardFrame context={noRolesContext} />,
};
