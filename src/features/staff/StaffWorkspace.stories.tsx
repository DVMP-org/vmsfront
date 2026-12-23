import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { playStorySmoke } from "@/components/ui/storybook-play";
import type { MaintenanceRequest } from "@/features/maintenance/api";
import type { Passage } from "@/features/checkpoints/api";

import type { StaffContext } from "./api";
import { StaffAccessOverview } from "./components/StaffAccessOverview";
import { StaffMaintenanceSection } from "./components/StaffMaintenanceSection";
import { StaffMovementLog } from "./components/StaffMovementLog";
import type { StaffMovementLogScope } from "./lib";
import { StaffSidebar } from "./StaffSidebar";

const genericContext = {
  site: {
    id: "site-harbour",
    organization_id: "org-harbour",
    parent_site_id: null,
    name: "Harbour Court",
    slug: "harbour-court",
    use_case: "residential",
    description: null,
    address: "1 Harbour Way",
    timezone: "Africa/Lagos",
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  employee_id: "employee-e2e",
  employee_name: "Casey Concierge",
  employee_number: "CON-001",
  status: "active",
  roles: [
    {
      id: "role-employee-concierge",
      name: "Concierge",
      code: "concierge",
      description: "Coordinates visitor reception without a dedicated work area",
      audience: "employee",
      domain: "hospitality",
      maintenance_categories: [],
      permissions: ["visitors.list", "visit_authorizations.show"],
    },
  ],
  effective_permissions: ["visitors.list", "visit_authorizations.show"],
  maintenance_categories: [],
  sections: [],
  movement_log_scope: "assigned_gate",
} as unknown as StaffContext;

const noRolesContext = {
  ...genericContext,
  roles: [],
  effective_permissions: [],
} as StaffContext;

const workspaceContext = {
  ...genericContext,
  employee_name: "Gate Guard",
  employee_number: "SEC-001",
  roles: [
    {
      id: "role-employee-security",
      name: "Security officer",
      code: "security_officer",
      description: "Checks visitors and records checkpoint passages",
      audience: "employee",
      domain: "security",
      maintenance_categories: [],
      permissions: [
        "checkpoint_events.list",
        "checkpoint_events.show",
        "checkpoint_events.record",
      ],
    },
    {
      id: "role-employee-electrician",
      name: "Electrician",
      code: "electrician",
      description: "Handles electrical maintenance work orders",
      audience: "employee",
      domain: "maintenance",
      maintenance_categories: ["electrical"],
      permissions: [
        "maintenance_work.list",
        "maintenance_work.show",
        "maintenance_work.update",
        "maintenance_work.resolve",
      ],
    },
  ],
  effective_permissions: [
    "checkpoint_events.list",
    "checkpoint_events.show",
    "checkpoint_events.record",
    "maintenance_work.list",
    "maintenance_work.show",
    "maintenance_work.update",
    "maintenance_work.resolve",
  ],
  maintenance_categories: ["electrical"],
  sections: ["checkpoints", "maintenance"],
} as unknown as StaffContext;

const maintenanceRequests = [
  {
    id: "maintenance-e2e",
    site_id: "site-harbour",
    place: { id: "place-e2e", name: "Harbour Court · Flat 4B" },
    domain: "residential",
    request_type: "request",
    category: "electrical",
    title: "Corridor light failure",
    description: "The second-floor corridor light is not working.",
    priority: "high",
    status: "assigned",
    assigned_to_employee: {
      id: "employee-e2e",
      user_id: "user-employee-e2e",
      display_name: "Gate Guard",
      email: "guard@example.test",
    },
    reported_by: null,
    contractor: null,
    approval_status: "not_required",
    scheduled_for: null,
    due_at: null,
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
  },
] as MaintenanceRequest[];

const movementItems = [
  {
    id: "movement-employee-1",
    subject_type: "site_employee",
    subject_site_employee_id: "employee-e2e",
    person_name: "Gate Guard",
    gate_id: "main-gate",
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
    gate_id: "main-gate",
    gate_name: "Main Gate",
    direction: "exit",
    outcome: "allowed",
    reason_code: "authorization_valid",
    credential_type: "badge_qr",
    credential_reference: "badge_qr",
    occurred_at: "2026-12-20T16:00:00Z",
  },
] as Passage[];

function QueryStory({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    queryClient.setQueryData(["staff", "maintenance", "site-harbour", 1], {
      items: maintenanceRequests,
      total: maintenanceRequests.length,
      page: 1,
      page_size: 50,
      total_pages: 1,
    });
    queryClient.setQueryData(
      ["staff", "movement-log", "site-harbour", 1],
      {
        items: movementItems,
        total: movementItems.length,
        page: 1,
        page_size: 20,
        total_pages: 1,
      },
    );
    return queryClient;
  });

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function MovementStory({ scope }: { scope: StaffMovementLogScope }) {
  return (
    <QueryStory>
      <StaffMovementLog
        siteId="site-harbour"
        scope={scope}
        timeZone="Africa/Lagos"
      />
    </QueryStory>
  );
}

const meta = {
  play: playStorySmoke,
  title: "Features/Staff/Staff workspace",
  component: StaffAccessOverview,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta<typeof StaffAccessOverview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AccessOverview: Story = {
  name: "Generic employee access overview",
  args: { context: genericContext },
  render: () => <StaffAccessOverview context={genericContext} />,
};

export const NoRoles: Story = {
  name: "Employee with no roles assigned",
  args: { context: noRolesContext },
  render: () => <StaffAccessOverview context={noRolesContext} />,
};

export const AssignedMaintenance: Story = {
  name: "Assigned maintenance work",
  args: { context: genericContext },
  render: () => (
    <QueryStory>
      <StaffMaintenanceSection
        siteId="site-harbour"
        categories={["electrical"]}
        permissions={workspaceContext.effective_permissions}
        timeZone="Africa/Lagos"
      />
    </QueryStory>
  ),
};

export const Sidebar: Story = {
  name: "Staff workspace sidebar",
  args: { context: workspaceContext },
  parameters: { layout: "fullscreen" },
  render: () => (
    <div className="h-[560px] w-[248px] border-r border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <StaffSidebar context={workspaceContext} />
    </div>
  ),
};

export const MovementLogAssignedGate: Story = {
  name: "Movement log for the assigned checkpoint",
  args: { context: genericContext },
  render: () => <MovementStory scope="assigned_gate" />,
};

export const MovementLogAllSite: Story = {
  name: "Movement log for every Site checkpoint",
  args: { context: genericContext },
  render: () => <MovementStory scope="all_site" />,
};
