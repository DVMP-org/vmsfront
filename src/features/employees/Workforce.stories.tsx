import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { playStorySmoke } from "@/components/ui/storybook-play";

import type {
  SiteEmployee,
  SiteEmployeeEvent,
  WorkforceOverview,
} from "./api";
import { EmployeeActivityTimeline } from "./components/EmployeeActivityTimeline";
import { EmployeeAssignmentsPanel } from "./components/EmployeeAssignmentsPanel";
import { EmployeeBadgeSummary } from "./components/EmployeeBadgeSummary";
import { EmployeeProfileSection } from "./components/EmployeeProfileSection";
import { WorkforceOverviewPanel } from "./components/WorkforceOverviewPanel";

const employee = {
  id: "employee-e2e",
  organization_id: "org-harbour",
  site_id: "site-harbour",
  employee_number: "SEC-001",
  status: "active",
  started_at: "2026-01-01T00:00:00Z",
  ended_at: null,
  roles: [
    {
      id: "role-employee-security",
      name: "Security officer",
      code: "security_officer",
      audience: "employee",
      domain: "security",
      maintenance_categories: [],
      permissions: ["checkpoint_events.record"],
    },
    {
      id: "role-employee-electrician",
      name: "Electrician",
      code: "electrician",
      audience: "employee",
      domain: "maintenance",
      maintenance_categories: ["electrical"],
      permissions: [
        "maintenance_work.list",
        "maintenance_work.show",
        "maintenance_work.update",
      ],
    },
  ],
  effective_permissions: [
    "checkpoint_events.record",
    "maintenance_work.list",
    "maintenance_work.show",
    "maintenance_work.update",
  ],
  maintenance_categories: ["electrical"],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
  user: {
    id: "user-employee-e2e",
    first_name: "Gate",
    last_name: "Guard",
    name: "Gate Guard",
    email: "guard@example.test",
    phone: "+15555550101",
    is_active: true,
  },
} as unknown as SiteEmployee;

const overview: WorkforceOverview = {
  total_employees: 8,
  active_employees: 6,
  suspended_employees: 1,
  ended_employees: 1,
  employees_without_roles: 1,
  active_badges: 5,
  expired_badges: 1,
  expiring_badges: 2,
  assigned_open_work: 4,
  inactive_with_assignments: 1,
  alerts: [
    {
      kind: "expiring_badges",
      label: "Badges expiring soon",
      detail: "Two active badges expire within the next 30 days.",
      count: 2,
      severity: "warning",
    },
    {
      kind: "employees_without_roles",
      label: "Employees without roles",
      detail: "One active employee has no employee role assigned.",
      count: 1,
      severity: "warning",
    },
  ],
};

const events: SiteEmployeeEvent[] = [
  {
    id: "event-1",
    site_employee_id: employee.id,
    event_type: "status_changed",
    actor_name: "Site Admin",
    source: "manual",
    reason: "Missed two shifts",
    data: {},
    occurred_at: "2026-01-02T09:00:00Z",
  },
  {
    id: "event-2",
    site_employee_id: employee.id,
    event_type: "roles_replaced",
    actor_name: "Site Admin",
    source: "manual",
    reason: null,
    data: {},
    occurred_at: "2026-01-01T09:00:00Z",
  },
];

const meta = {
  play: playStorySmoke,
  title: "Features/Employees/Employee detail sections",
  component: WorkforceOverviewPanel,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta<typeof WorkforceOverviewPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Workforce: Story = {
  name: "Workforce overview with alerts",
  args: {
    siteId: "site-harbour",
    overview,
    isPending: false,
    isError: false,
    isFetching: false,
    onRetry: () => undefined,
    canViewRoles: true,
  },
  render: (args) => <WorkforceOverviewPanel {...args} />,
};

export const Profile: Story = {
  name: "Employee profile and permissions",
  args: {
    siteId: "site-harbour",
    overview,
    isPending: false,
    isError: false,
    isFetching: false,
    onRetry: () => undefined,
  },
  render: () => (
    <div className="max-w-3xl">
      <EmployeeProfileSection employee={employee} timeZone="Africa/Lagos" />
    </div>
  ),
};

export const Activity: Story = {
  name: "Employee activity timeline",
  args: {
    siteId: "site-harbour",
    overview,
    isPending: false,
    isError: false,
    isFetching: false,
    onRetry: () => undefined,
  },
  render: () => (
    <div className="max-w-3xl">
      <EmployeeActivityTimeline
        events={events}
        page={1}
        totalPages={2}
        isPending={false}
        isError={false}
        isFetching={false}
        onRetry={() => undefined}
        onPageChange={() => undefined}
        timeZone="Africa/Lagos"
      />
    </div>
  ),
};

export const AssignmentsAndBadges: Story = {
  name: "Employee assignments and badge summary",
  args: {
    siteId: "site-harbour",
    overview,
    isPending: false,
    isError: false,
    isFetching: false,
    onRetry: () => undefined,
  },
  render: () => (
    <div className="grid max-w-4xl gap-4 sm:grid-cols-2">
      <EmployeeAssignmentsPanel
        checkpointAssignments={[
          {
            id: "assignment-1",
            gate_id: "gate-1",
            gate_name: "North gate",
            assigned_at: "2026-01-03T07:00:00Z",
          },
        ]}
        maintenance={{ assigned_open: 2, in_progress: 1, overdue: 1 }}
        timeZone="Africa/Lagos"
      />
      <EmployeeBadgeSummary
        credentials={[
          {
            id: "badge-1",
            site_employee_id: employee.id,
            credential_type: "badge_qr",
            label: "Main gate badge",
            status: "active",
            issued_at: "2026-01-03T08:00:00Z",
            expires_at: "2026-12-31T08:00:00Z",
            last_used_at: "2026-01-04T06:30:00Z",
          },
        ]}
        timeZone="Africa/Lagos"
      />
    </div>
  ),
};
