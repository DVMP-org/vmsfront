"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { useSiteAccess } from "@/features/context/use-site-access";
import { parseApiError } from "@/lib/error-utils";
import { useAppStore } from "@/store/app-store";

import { EmployeeBadgeDialog } from "../EmployeeBadgeDialog";
import { employeeDisplayName, employeeRegisterHref } from "../lib";
import {
  useResendSiteEmployeeOnboarding,
  useSiteEmployeeEvents,
  useSiteEmployeeOverview,
} from "../queries";
import { EmployeeActivityTimeline } from "./EmployeeActivityTimeline";
import { EmployeeAssignmentsPanel } from "./EmployeeAssignmentsPanel";
import { EmployeeBadgeSummary } from "./EmployeeBadgeSummary";
import { EmployeeEditDrawer } from "./EmployeeEditDrawer";
import { EmployeeProfileSection } from "./EmployeeProfileSection";
import { EmployeeRolesDrawer } from "./EmployeeRolesDrawer";
import { EmployeeStatusBadge } from "./EmployeeStatusBadge";

const ACTIVITY_PAGE_SIZE = 10;

export function EmployeeDetailScreen({ employeeId }: { employeeId: string }) {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const siteId = selectedSite?.id;
  const access = useSiteAccess();
  const searchParams = useSearchParams();
  const canView = access.isAdministrator && access.allowed("employees.show");
  const canUpdate = access.isAdministrator && access.allowed("employees.update");
  const canListRoles = access.isAdministrator && access.allowed("roles.list");
  const canAssignRoles = canListRoles && access.allowed("roles.update");
  const canListBadges =
    access.isAdministrator && access.allowed("employees.show");

  const overview = useSiteEmployeeOverview(siteId, employeeId, canView);
  const [activityPage, setActivityPage] = useState(1);
  const events = useSiteEmployeeEvents(
    siteId,
    employeeId,
    { page: activityPage, page_size: ACTIVITY_PAGE_SIZE },
    canView,
  );
  const resendOnboarding = useResendSiteEmployeeOnboarding(siteId);
  const [editOpen, setEditOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [badgesOpen, setBadgesOpen] = useState(false);

  const backHref = employeeRegisterHref(searchParams.toString(), siteId);
  const breadcrumb = (
    <Link
      href={backHref}
      className="mb-3 inline-flex min-h-9 items-center gap-1 rounded-[var(--vms-radius-control)] px-2 text-xs font-medium text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
    >
      <ArrowLeft aria-hidden className="h-3.5 w-3.5" />
      All employees
    </Link>
  );

  if (!siteId) {
    return (
      <main className="space-y-5 pb-10">
        <EmptyState
          title="Select a Site"
          description="Choose the Site whose employee you want to review."
        />
      </main>
    );
  }

  if (!canView) {
    return (
      <main className="space-y-5 pb-10">
        <PageHeader
          eyebrow="Site employee"
          title="Employee record"
          breadcrumbs={breadcrumb}
        />
        <InlineAlert tone="info">
          Viewing a Site employee requires the employees.show Site permission.
        </InlineAlert>
      </main>
    );
  }

  if (overview.isPending && !overview.data) {
    return (
      <main className="space-y-5 pb-10">
        <PageHeader
          eyebrow="Site employee"
          title="Employee record"
          breadcrumbs={breadcrumb}
        />
        <div
          role="status"
          aria-label="Loading Site employee"
          className="space-y-3"
        >
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </main>
    );
  }

  if (overview.isError && !overview.data) {
    return (
      <main className="space-y-5 pb-10">
        <PageHeader
          eyebrow="Site employee"
          title="Employee record"
          breadcrumbs={breadcrumb}
        />
        <InlineAlert
          tone="danger"
          title="Employee could not be loaded"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={overview.isFetching}
              onClick={() => void overview.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(overview.error).message}
        </InlineAlert>
      </main>
    );
  }

  const data = overview.data;
  if (!data) return null;
  const employee = data.employee;

  return (
    <main className="space-y-5 pb-10">
      <PageHeader
        eyebrow="Site employee"
        title={employeeDisplayName(employee)}
        breadcrumbs={breadcrumb}
        description={
          <span>
            {employee.user.email}
            {employee.employee_number ? ` · ${employee.employee_number}` : ""}
            {employee.user.phone ? ` · ${employee.user.phone}` : ""}
          </span>
        }
        metadata={
          <div className="flex flex-wrap items-center gap-2">
            <EmployeeStatusBadge status={employee.status} />
            {employee.roles.map((role) => (
              <Badge key={role.id} variant="neutral">
                {role.name}
              </Badge>
            ))}
          </div>
        }
        primaryAction={
          canUpdate ? (
            <Button
              type="button"
              onClick={() => {
                setEditOpen(true);
              }}
            >
              Edit employee
            </Button>
          ) : undefined
        }
        secondaryActions={
          canAssignRoles || canListBadges || canUpdate ? (
            <>
              {canAssignRoles ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRolesOpen(true)}
                >
                  Manage roles
                </Button>
              ) : null}
              {canListBadges ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setBadgesOpen(true)}
                >
                  Manage badges
                </Button>
              ) : null}
              {canUpdate ? (
                <Button
                  type="button"
                  variant="outline"
                  isLoading={resendOnboarding.isPending}
                  onClick={() => resendOnboarding.mutate(employee.id)}
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Resend onboarding
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      />

      {overview.isError && data ? (
        <InlineAlert
          tone="warning"
          title="Employee details could not be refreshed"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={overview.isFetching}
              onClick={() => void overview.refetch()}
            >
              Retry
            </Button>
          }
        >
          Showing the last loaded employee record.
        </InlineAlert>
      ) : null}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <EmployeeProfileSection
            employee={employee}
            timeZone={access.siteTimezone}
          />
          <EmployeeActivityTimeline
            events={events.data?.items}
            page={activityPage}
            totalPages={events.data?.total_pages ?? 0}
            isPending={events.isPending}
            isError={events.isError}
            isFetching={events.isFetching}
            errorMessage={
              events.isError ? parseApiError(events.error).message : null
            }
            onRetry={() => void events.refetch()}
            onPageChange={setActivityPage}
            timeZone={access.siteTimezone}
          />
        </div>
        <aside className="flex flex-col gap-4 xl:sticky xl:top-4">
          <EmployeeBadgeSummary
            credentials={data.credentials}
            timeZone={access.siteTimezone}
          />
          <EmployeeAssignmentsPanel
            checkpointAssignments={data.checkpoint_assignments}
            maintenance={data.maintenance}
            timeZone={access.siteTimezone}
          />
        </aside>
      </div>

      <EmployeeEditDrawer
        siteId={siteId}
        employee={editOpen ? employee : null}
        onClose={() => setEditOpen(false)}
      />
      <EmployeeRolesDrawer
        siteId={siteId}
        employee={rolesOpen ? employee : null}
        canListRoles={canListRoles}
        onClose={() => setRolesOpen(false)}
      />
      <EmployeeBadgeDialog
        siteId={siteId}
        employee={badgesOpen ? employee : null}
        canManage={canUpdate}
        onClose={() => setBadgesOpen(false)}
      />
    </main>
  );
}
