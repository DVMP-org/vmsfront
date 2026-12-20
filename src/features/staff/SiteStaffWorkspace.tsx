"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/Badge";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";

import type { StaffContext } from "./api";
import { StaffAccessOverview } from "./components/StaffAccessOverview";
import { StaffCheckpointSection } from "./components/StaffCheckpointSection";
import { StaffMaintenanceSection } from "./components/StaffMaintenanceSection";
import { staffWorkspaceKind, uniqueRoleDomains } from "./lib";
import { useStaffContext } from "./queries";

function staffStatusTone(status: string) {
  if (status === "active") return "success" as const;
  if (status === "suspended") return "warning" as const;
  return "neutral" as const;
}

export function StaffWorkspaceDashboard({
  context,
  siteId,
  checkpointsReady = true,
  checkpointConsole,
}: {
  context: StaffContext;
  siteId: string;
  checkpointsReady?: boolean;
  /** Allows the Storybook dashboard to embed the real console query state. */
  checkpointConsole?: ReactNode;
}) {
  const staff = context;
  const kind = staffWorkspaceKind(staff.sections);
  const domains = uniqueRoleDomains(staff.roles);
  const needsCheckpoints = kind === "checkpoints" || kind === "mixed";
  const roleSummary = staff.roles.length
    ? staff.roles.map((role) => role.name).join(" · ")
    : "No employee roles are assigned yet.";

  return (
    <div className="space-y-6 pb-10">
      <div id="staff-overview" className="scroll-mt-24">
        <PageHeader
          eyebrow="Staff workspace"
          title={staff.site.name}
          description={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {staff.employee_name ? (
                <>
                  <span className="font-medium text-[var(--vms-ink)]">
                    {staff.employee_name}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              ) : null}
              <span>{roleSummary}</span>
            </span>
          }
          metadata={
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={staffStatusTone(staff.status)}>
                {humanize(staff.status)}
              </Badge>
              {staff.employee_number ? (
                <Badge variant="outline">{staff.employee_number}</Badge>
              ) : null}
              {domains.map((domain) => (
                <Badge key={domain} variant="outline">
                  {humanize(domain)}
                </Badge>
              ))}
              {staff.maintenance_categories.length ? (
                <Badge variant="neutral">
                  {staff.maintenance_categories.length} work categories
                </Badge>
              ) : null}
            </div>
          }
        />
      </div>

      {kind === "generic" ? (
        <StaffAccessOverview context={staff} />
      ) : null}

      {kind === "maintenance" || kind === "mixed" ? (
        <StaffMaintenanceSection
          siteId={siteId}
          categories={staff.maintenance_categories}
          permissions={staff.effective_permissions}
          timeZone={staff.site.timezone}
        />
      ) : null}

      {needsCheckpoints ? (
        checkpointsReady ? (
          <StaffCheckpointSection
            siteId={siteId}
            movementLogScope={staff.movement_log_scope}
            timeZone={staff.site.timezone}
            checkpointConsole={checkpointConsole}
          />
        ) : (
          <p role="status">Preparing checkpoint operations…</p>
        )
      ) : null}
    </div>
  );
}

export function SiteStaffWorkspace({ siteId }: { siteId: string }) {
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
        <p role="status">Loading staff workspace…</p>
      </div>
    );
  }

  if (context.isError) {
    const parsed = parseApiError(context.error);
    return (
      <div className="space-y-5 pb-10">
        <PageHeader title="Staff workspace" />
        <InlineAlert tone="danger" title="Staff workspace unavailable">
          {parsed.message}
        </InlineAlert>
      </div>
    );
  }

  return (
    <StaffWorkspaceDashboard
      context={context.data}
      siteId={siteId}
      checkpointsReady={selectedSite?.id === siteId}
    />
  );
}
