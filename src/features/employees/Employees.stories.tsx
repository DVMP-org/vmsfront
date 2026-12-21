import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { playStorySmoke } from "@/components/ui/storybook-play";

import { EmployeeBadgeDialog } from "./EmployeeBadgeDialog";
import type { EmployeeBadge, SiteEmployee } from "./api";

const activeEmployee = {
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
  ],
  effective_permissions: ["checkpoint_events.record"],
  maintenance_categories: [],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  user: {
    id: "user-employee-e2e",
    first_name: "Gate",
    last_name: "Guard",
    name: "Gate Guard",
    email: "guard@example.test",
    is_active: true,
  },
} as unknown as SiteEmployee;

const suspendedEmployee = {
  ...activeEmployee,
  status: "suspended",
} as SiteEmployee;

const activeBadge: EmployeeBadge = {
  id: "employee-badge-1",
  site_employee_id: activeEmployee.id,
  credential_type: "badge_qr",
  label: "Main gate badge",
  status: "active",
  issued_at: "2026-12-20T09:00:00Z",
  expires_at: null,
  suspended_at: null,
  revoked_at: null,
  last_used_at: "2026-12-20T11:45:00Z",
};

const suspendedBadge: EmployeeBadge = {
  ...activeBadge,
  id: "employee-badge-2",
  label: "Old shift badge",
  status: "suspended",
  suspended_at: "2026-12-20T10:00:00Z",
  last_used_at: null,
};

const replacedBadge: EmployeeBadge = {
  ...activeBadge,
  id: "employee-badge-3",
  label: "Replaced badge",
  status: "replaced",
  revoked_at: "2026-12-20T09:30:00Z",
  last_used_at: null,
};

const expiringBadge: EmployeeBadge = {
  ...activeBadge,
  id: "employee-badge-4",
  label: "Temporary event badge",
  expires_at: "2027-01-15T09:00:00Z",
  warning: "This badge expires in 25 days.",
};

function BadgeDialogStory({
  employee,
  credentials,
  canManage = true,
}: {
  employee: SiteEmployee;
  credentials: EmployeeBadge[];
  canManage?: boolean;
}) {
  const [client] = useState(() => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    });
    queryClient.setQueryData(
      ["site-employee-badges", "site-harbour", employee.id],
      credentials,
    );
    return queryClient;
  });

  return (
    <QueryClientProvider client={client}>
      <EmployeeBadgeDialog
        siteId="site-harbour"
        employee={employee}
        canManage={canManage}
        onClose={() => undefined}
      />
    </QueryClientProvider>
  );
}

const meta = {
  play: playStorySmoke,
  title: "Features/Employees/Employee badges",
  component: EmployeeBadgeDialog,
  tags: ["autodocs"],
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof EmployeeBadgeDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoBadge: Story = {
  name: "Active employee with no badge",
  args: {
    siteId: "site-harbour",
    employee: activeEmployee,
    canManage: true,
    onClose: () => undefined,
  },
  render: () => (
    <BadgeDialogStory employee={activeEmployee} credentials={[]} />
  ),
};

export const BadgeLifecycle: Story = {
  name: "Badge lifecycle with active and historical badges",
  args: {
    siteId: "site-harbour",
    employee: activeEmployee,
    canManage: true,
    onClose: () => undefined,
  },
  render: () => (
    <BadgeDialogStory
      employee={activeEmployee}
      credentials={[activeBadge, suspendedBadge, replacedBadge]}
    />
  ),
};

export const ExpiringBadge: Story = {
  name: "Employee badge with an expiry",
  args: {
    siteId: "site-harbour",
    employee: activeEmployee,
    canManage: true,
    onClose: () => undefined,
  },
  render: () => (
    <BadgeDialogStory employee={activeEmployee} credentials={[expiringBadge]} />
  ),
};

export const SuspendedEmployee: Story = {
  name: "Suspended employee cannot issue a new badge",
  args: {
    siteId: "site-harbour",
    employee: suspendedEmployee,
    canManage: true,
    onClose: () => undefined,
  },
  render: () => (
    <BadgeDialogStory
      employee={suspendedEmployee}
      credentials={[suspendedBadge]}
    />
  ),
};

export const ReadOnly: Story = {
  name: "Read-only employee badge view",
  args: {
    siteId: "site-harbour",
    employee: activeEmployee,
    canManage: false,
    onClose: () => undefined,
  },
  render: () => (
    <BadgeDialogStory
      employee={activeEmployee}
      credentials={[activeBadge]}
      canManage={false}
    />
  ),
};
