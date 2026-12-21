"use client";

import { useEffect } from "react";
import { UserRound } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";

import type { StaffContext } from "./api";
import { StaffBadgePanel } from "./components/StaffBadgePanel";
import { staffStatusTone } from "./lib";
import { useStaffContext } from "./queries";

function StaffProfileCard({ context }: { context: StaffContext }) {
  return (
    <section
      aria-labelledby="staff-profile-heading"
      className="space-y-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5"
    >
      <div>
        <h2
          id="staff-profile-heading"
          className="flex items-center gap-2 text-base font-semibold text-[var(--vms-ink)]"
        >
          <UserRound className="h-4 w-4" aria-hidden="true" />
          Employee profile
        </h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          Your details at {context.site.name}.
        </p>
      </div>
      <dl className="space-y-3">
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Name
          </dt>
          <dd className="mt-0.5 text-sm font-medium">{context.employee_name}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Employee number
          </dt>
          <dd className="mt-0.5 text-sm font-medium">
            {context.employee_number || "Not set"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Status
          </dt>
          <dd className="mt-0.5">
            <Badge variant={staffStatusTone(context.status)}>
              {humanize(context.status)}
            </Badge>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Roles
          </dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {context.roles.length ? (
              context.roles.map((role) => (
                <Badge key={role.id} variant="neutral">
                  {role.name}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-[var(--vms-ink-muted)]">
                No roles assigned
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--vms-ink-muted)]">
            Work categories
          </dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {context.maintenance_categories.length ? (
              context.maintenance_categories.map((category) => (
                <Badge key={category} variant="outline">
                  {humanize(category)}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-[var(--vms-ink-muted)]">None</span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function StaffSettingsScreen({ siteId }: { siteId: string }) {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const setSelectedSite = useAppStore((state) => state.setSelectedSite);
  const context = useStaffContext(siteId);

  useEffect(() => {
    if (!context.data) return;
    if (selectedSite?.id === context.data.site.id) return;
    setSelectedSite({
      id: context.data.site.id,
      name: context.data.site.name,
    });
  }, [context.data, selectedSite?.id, setSelectedSite]);

  if (context.isPending) {
    return (
      <div className="space-y-5 pb-10">
        <PageHeader title="Settings" />
        <div role="status" aria-label="Loading staff settings">
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (context.isError) {
    return (
      <div className="space-y-5 pb-10">
        <PageHeader title="Settings" />
        <InlineAlert tone="danger" title="Could not load settings">
          {parseApiError(context.error).message}
        </InlineAlert>
      </div>
    );
  }

  const staff = context.data;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Settings"
        description="View your employee profile and checkpoint badge."
      />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
        <StaffBadgePanel siteId={siteId} context={staff} />
        <aside className="xl:sticky xl:top-4">
          <StaffProfileCard context={staff} />
        </aside>
      </div>
    </div>
  );
}
