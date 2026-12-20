"use client";

import { useEffect } from "react";

import { Badge } from "@/components/ui/Badge";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";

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
      <main className="space-y-5 pb-10">
        <p role="status">Loading staff workspace…</p>
      </main>
    );
  }

  if (context.isError) {
    const parsed = parseApiError(context.error);
    return (
      <main className="space-y-5 pb-10">
        <PageHeader title="Staff workspace" />
        <InlineAlert tone="danger" title="Staff workspace unavailable">
          {parsed.message}
        </InlineAlert>
      </main>
    );
  }

  const staff = context.data;
  const kind = staffWorkspaceKind(staff.sections);
  const domains = uniqueRoleDomains(staff.roles);
  const needsCheckpoints =
    kind === "checkpoints" || kind === "mixed";
  const checkpointsReady = selectedSite?.id === siteId;

  return (
    <main className="space-y-6 pb-10">
      <PageHeader
        eyebrow={
          staff.employee_number
            ? `Employee ${staff.employee_number}`
            : "Site staff"
        }
        title={staff.site.name}
        description={
          staff.roles.length
            ? staff.roles.map((role) => role.name).join(" · ")
            : "No employee roles are assigned yet."
        }
        metadata={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={staffStatusTone(staff.status)}>
              {humanize(staff.status)}
            </Badge>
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

      {kind === "generic" ? (
        <StaffAccessOverview context={staff} />
      ) : null}

      {kind === "maintenance" || kind === "mixed" ? (
        <StaffMaintenanceSection
          siteId={siteId}
          categories={staff.maintenance_categories}
        />
      ) : null}

      {needsCheckpoints ? (
        checkpointsReady ? (
          <StaffCheckpointSection
            siteId={siteId}
            movementLogScope={staff.movement_log_scope}
          />
        ) : (
          <p role="status">Preparing checkpoint operations…</p>
        )
      ) : null}
    </main>
  );
}
