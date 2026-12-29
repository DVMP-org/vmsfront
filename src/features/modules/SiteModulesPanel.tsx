"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BedDouble,
  Bell,
  Bot,
  Building2,
  Calculator,
  CalendarDays,
  FileText,
  HardHat,
  Home,
  Megaphone,
  Receipt,
  Save,
  Scale,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Switch";
import {
  DataTable,
  type BulkAction,
  type Column,
} from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import {
  siteModulesApi,
  type DomainModuleKey,
  type SiteModule,
  type SiteModuleList,
} from "./api";

const moduleIcons: Record<DomainModuleKey, LucideIcon> = {
  properties: Building2,
  people: Users,
  billing: Receipt,
  access_control: ShieldCheck,
  maintenance: Wrench,
  service_requests: Bell,
  communication: Megaphone,
  documents: FileText,
  contractors: HardHat,
  ai_assistant: Bot,
  residential: Home,
  commercial: Store,
  hospitality: BedDouble,
  leases: Scale,
  reservations: CalendarDays,
  housekeeping: Sparkles,
  shared_facilities: Share2,
  expense_allocation: Calculator,
};

type ModuleRow = SiteModule & { stagedEnabled: boolean };

export function SiteModulesPanel({
  siteId,
  siteName,
  canEdit,
}: {
  siteId: string;
  siteName: string;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["site-modules", siteId],
    queryFn: () => siteModulesApi.get(siteId),
    retry: false,
  });
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!query.data) return;
    setDraft(
      Object.fromEntries(
        query.data.modules.map((module) => [module.key, module.enabled]),
      ),
    );
    setSelectedRows(new Set());
  }, [query.data]);

  const rows = useMemo<ModuleRow[]>(
    () =>
      (query.data?.modules ?? []).map((module) => ({
        ...module,
        stagedEnabled: draft[module.key] ?? module.enabled,
      })),
    [draft, query.data],
  );
  const enabledChanges = rows.filter(
    (module) => module.stagedEnabled !== module.enabled,
  );
  const pendingCount = enabledChanges.length;
  const save = useMutation({
    mutationFn: () =>
      siteModulesApi.update(
        siteId,
        rows.map((module) => ({
          key: module.key,
          enabled: module.stagedEnabled,
        })),
      ),
    onSuccess: (updated) => {
      queryClient.setQueryData(["site-modules", siteId], updated);
      void queryClient.invalidateQueries({ queryKey: ["workspace-context"] });
      toast.success("Site modules updated.");
    },
    onError: (error) => {
      toast.error(parseApiError(error).message);
    },
  });

  function setModulesEnabled(keys: string[], enabled: boolean) {
    setDraft((current) => {
      const next = { ...current };
      for (const key of keys) next[key] = enabled;
      return next;
    });
  }

  function resetDraft() {
    if (!query.data) return;
    setDraft(
      Object.fromEntries(
        query.data.modules.map((module) => [module.key, module.enabled]),
      ),
    );
    setSelectedRows(new Set());
  }

  const bulkActions: BulkAction[] = canEdit
    ? [
        {
          label: "Enable selected",
          onClick: (ids) => setModulesEnabled(ids, true),
        },
        {
          label: "Disable selected",
          variant: "outline",
          onClick: (ids) => setModulesEnabled(ids, false),
        },
      ]
    : [];

  const columns: Column<ModuleRow>[] = [
    {
      key: "label",
      header: "Module",
      sortable: true,
      minWidth: 280,
      accessor: (module) => {
        const Icon = moduleIcons[module.key] ?? Building2;
        return (
          <div className="flex min-w-48 items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold text-[var(--vms-ink)]">
                {module.label}
              </p>
              <p className="mt-0.5 text-xs font-normal leading-5 text-[var(--vms-ink-muted)]">
                {module.description}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: "scope",
      header: "Availability",
      sortable: true,
      minWidth: 120,
      accessor: () => (
        <span className="text-xs font-medium text-[var(--vms-ink-muted)]">
          this Site
        </span>
      ),
      responsiveHide: "md",
    },
    {
      key: "stagedEnabled",
      header: "Status",
      minWidth: 184,
      sortable: true,
      accessor: (module) => (
        <ModuleStatusControl
          module={module}
          disabled={!canEdit || save.isPending}
          onChange={(enabled) => setModulesEnabled([module.key], enabled)}
        />
      ),
    },
    {
      key: "change",
      header: "Change",
      minWidth: 110,
      accessor: (module) =>
        module.stagedEnabled === module.enabled ? (
          <span className="text-xs text-[var(--vms-ink-muted)]">Saved</span>
        ) : (
          <span className="text-xs font-semibold text-[var(--vms-coral)]">
            Pending
          </span>
        ),
      responsiveHide: "sm",
    },
  ];

  if (query.isPending) {
    return (
      <section
        aria-label="Site modules"
        className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5"
      >
        <Skeleton className="h-6 w-48" />
        <Skeleton className="mt-3 h-4 w-full max-w-xl" />
        <Skeleton className="mt-5 h-48 w-full" />
      </section>
    );
  }

  if (query.isError && !query.data) {
    return (
      <InlineAlert
        tone="danger"
        title="Site modules could not be loaded"
        action={
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      >
        {parseApiError(query.error).message}
      </InlineAlert>
    );
  }

  return (
    <section
      aria-labelledby="site-modules-heading"
      className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]"
    >
      {query.isError ? (
        <div className="p-4 pb-0">
          <InlineAlert
            tone="warning"
            title="Showing saved Site modules"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
              >
                Retry
              </Button>
            }
          >
            {parseApiError(query.error).message}
          </InlineAlert>
        </div>
      ) : null}
      <header className="flex flex-col gap-3 border-b border-[var(--vms-line)] p-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
            Operating configuration
          </p>
          <h3
            id="site-modules-heading"
            className="mt-1 text-lg font-semibold tracking-[-0.02em]"
          >
            Modules for {siteName}
          </h3>
          <p className="mt-1 max-w-2xl text-sm leading-5 text-[var(--vms-ink-muted)]">
            Choose the workflows this Site offers. The organization&apos;s{" "}
            {humanize(query.data.effective_use_case)} context still controls
            which modules are available.
          </p>
        </div>
        {canEdit ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pendingCount === 0 || save.isPending}
              onClick={resetDraft}
            >
              Reset
            </Button>
            <Button
              size="sm"
              disabled={pendingCount === 0}
              isLoading={save.isPending}
              loadingLabel="Saving…"
              onClick={() => save.mutate()}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save {pendingCount ? `${pendingCount} changes` : "changes"}
            </Button>
          </div>
        ) : null}
      </header>
      <div className="p-4 sm:p-5">
        {rows.length ? (
          <DataTable
            data={rows}
            columns={columns}
            getRowId={(module) => module.key}
            selectable={canEdit}
            selectedRows={selectedRows}
            onSelectionChange={setSelectedRows}
            bulkActions={bulkActions}
            availableFilters={[
              {
                field: "stagedEnabled",
                label: "Status",
                type: "select",
                options: [
                  { value: "true", label: "Enabled" },
                  { value: "false", label: "Disabled" },
                ],
              },
            ]}
            initialSort="label"
            searchPlaceholder="Search modules"
            emptyMessage="No modules match this view."
            mobileSummary={(module) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{module.label}</p>
                    <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                      {module.description}
                    </p>
                  </div>
                  <ModuleStatusControl
                    module={module}
                    disabled={!canEdit || save.isPending}
                    onChange={(enabled) =>
                      setModulesEnabled([module.key], enabled)
                    }
                  />
                </div>
              </div>
            )}
          />
        ) : (
          <EmptyState
            title="No Site modules available"
            description="this Site's operating use case does not currently expose configurable modules."
          />
        )}
      </div>
    </section>
  );
}

function ModuleStatusControl({
  module,
  disabled,
  onChange,
}: {
  module: ModuleRow;
  disabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <span className="grid min-w-[8.75rem] grid-cols-[44px_1fr] items-center gap-x-3 whitespace-nowrap">
      <Switch
        checked={module.stagedEnabled}
        onChange={onChange}
        label={module.label}
        description={`${module.stagedEnabled ? "Enabled" : "Disabled"} for this Site`}
        disabled={disabled}
      />
      <span className="min-w-[4.25rem] text-xs font-semibold text-[var(--vms-ink)]">
        {module.stagedEnabled ? "Enabled" : "Disabled"}
      </span>
    </span>
  );
}
