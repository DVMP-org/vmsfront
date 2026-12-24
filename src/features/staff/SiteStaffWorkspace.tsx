"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Activity, ListChecks, ScanLine, ShieldCheck } from "lucide-react";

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
import { StaffMovementLog } from "./components/StaffMovementLog";
import { staffWorkspaceKind, uniqueRoleDomains } from "./lib";
import { useStaffContext } from "./queries";

type StaffView = "overview" | "work" | "checkpoint" | "movement" | "access";

function defaultStaffView(
  kind: ReturnType<typeof staffWorkspaceKind>,
): StaffView {
  if (kind === "maintenance") return "work";
  if (kind === "checkpoints") return "checkpoint";
  if (kind === "generic") return "access";
  return "overview";
}

function staffViewFromHash(
  hash: string,
  kind: ReturnType<typeof staffWorkspaceKind>,
): StaffView {
  const viewByHash: Record<string, StaffView> = {
    "#staff-overview": "overview",
    "#staff-work": "work",
    "#staff-checkpoint": "checkpoint",
    "#movement-log": "movement",
    "#staff-access": "access",
  };
  const requested = viewByHash[hash];
  if (!requested || requested === "overview")
    return requested ?? defaultStaffView(kind);
  if (requested === "work" && (kind === "maintenance" || kind === "mixed"))
    return requested;
  if (
    (requested === "checkpoint" || requested === "movement") &&
    (kind === "checkpoints" || kind === "mixed")
  )
    return requested;
  if (requested === "access" && kind === "generic") return requested;
  return defaultStaffView(kind);
}

function StaffTaskChooser({
  kind,
}: {
  kind: ReturnType<typeof staffWorkspaceKind>;
}) {
  const tasks = [
    ...(kind === "maintenance" || kind === "mixed"
      ? [
          {
            href: "#staff-work",
            label: "Assigned work",
            description: "Review and update requests assigned to you.",
            Icon: ListChecks,
          },
        ]
      : []),
    ...(kind === "checkpoints" || kind === "mixed"
      ? [
          {
            href: "#staff-checkpoint",
            label: "Checkpoint operations",
            description: "Check credentials at your assigned checkpoint.",
            Icon: ScanLine,
          },
          {
            href: "#movement-log",
            label: "Movement log",
            description: "Review entries and exits visible to your role.",
            Icon: Activity,
          },
        ]
      : []),
    ...(kind === "generic"
      ? [
          {
            href: "#staff-access",
            label: "Access overview",
            description: "Review your Site roles and permissions.",
            Icon: ShieldCheck,
          },
        ]
      : []),
  ];

  return (
    <section
      aria-labelledby="staff-tasks-heading"
      className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]"
    >
      <h2 id="staff-tasks-heading" className="px-4 pt-4 text-sm font-semibold">
        Choose a staff task
      </h2>
      <ul className="mt-2 divide-y divide-[var(--vms-line)]">
        {tasks.map(({ href, label, description, Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]"
            >
              <Icon
                aria-hidden="true"
                className="h-5 w-5 shrink-0 text-[var(--vms-ink-muted)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[var(--vms-ink)]">
                  {label}
                </span>
                <span className="mt-0.5 block text-sm text-[var(--vms-ink-muted)]">
                  {description}
                </span>
              </span>
              <span aria-hidden="true" className="text-[var(--vms-ink-muted)]">
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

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
  const [view, setView] = useState<StaffView>(() => defaultStaffView(kind));
  const roleSummary = staff.roles.length
    ? staff.roles.map((role) => role.name).join(" · ")
    : "No employee roles";

  useEffect(() => {
    const syncView = () =>
      setView(staffViewFromHash(window.location.hash, kind));
    syncView();
    window.addEventListener("hashchange", syncView);
    return () => window.removeEventListener("hashchange", syncView);
  }, [kind]);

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

      {view === "overview" ? <StaffTaskChooser kind={kind} /> : null}

      {view === "access" && kind === "generic" ? (
        <StaffAccessOverview context={staff} />
      ) : null}

      {view === "work" && (kind === "maintenance" || kind === "mixed") ? (
        <StaffMaintenanceSection
          siteId={siteId}
          categories={staff.maintenance_categories}
          permissions={staff.effective_permissions}
          timeZone={staff.site.timezone}
        />
      ) : null}

      {view === "checkpoint" && needsCheckpoints ? (
        checkpointsReady ? (
          <StaffCheckpointSection
            siteId={siteId}
            movementLogScope={staff.movement_log_scope}
            timeZone={staff.site.timezone}
            checkpointConsole={checkpointConsole}
            showMovementLog={false}
          />
        ) : (
          <p role="status">Loading checkpoints…</p>
        )
      ) : null}

      {view === "movement" && needsCheckpoints ? (
        <StaffMovementLog
          siteId={siteId}
          scope={staff.movement_log_scope}
          timeZone={staff.site.timezone}
        />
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
        <InlineAlert tone="danger" title="Could not load staff workspace">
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
