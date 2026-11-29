"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Bell,
  Building2,
  Cable,
  CalendarClock,
  Settings2,
  ShieldCheck,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { PageHeader } from "@/components/ui/PageHeader";
import { fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { EmptyState } from "@/components/ui/EmptyState";
import { SiteModulesPanel } from "@/features/modules/SiteModulesPanel";
import { SiteRolesPanel } from "@/features/managers/SiteRolesPanel";
import { SitePoliciesPanel } from "@/features/policies/components/SitePoliciesPanel";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import { ImportModelsDrawer } from "@/features/organization-workspace/components/ImportModelsDrawer";
import type { OrganizationImportModel } from "@/features/organization-workspace/api";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { workspacePermissions } from "@/features/context/api";
import { sitesApi } from "@/features/sites/api";
import { useAppStore } from "@/store/app-store";
import { humanize } from "@/lib/strings";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  SiteDetail,
  SiteNotificationSettings,
} from "@/features/sites/api";
import PageLoader from "@/components/ui/PageLoader";

export function SiteConfiguration() {
  const [activeTab, setActiveTab] = useState<
    | "general"
    | "gates"
    | "access"
    | "roles"
    | "operations"
    | "policies"
    | "notifications"
  >("general");
  const [importOpen, setImportOpen] = useState(false);
  const selectedSite = useAppStore((state) => state.selectedSite);
  const workspace = useWorkspaceContext();
  const property = useQuery({
    queryKey: ["site-configuration-site", selectedSite?.id],
    queryFn: () => sitesApi.get(selectedSite!.id),
    enabled: !!selectedSite?.id,
    retry: false,
  });

  if (!selectedSite?.id) {
    return (
      <main className="space-y-5 pb-10">
        <PageHeader eyebrow="Site administration" title="Site configuration" />
        <EmptyState
          title="Select a site workspace"
          description="Site modules and operating configuration are managed inside a site workspace."
          action={
            <Button asChild>
              <Link href="/admin">Open workspace</Link>
            </Button>
          }
        />
      </main>
    );
  }

  if (property.isPending) {
    return (
      <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
        <PageLoader message="Loading site configuration…" />
      </main>
    );
  }
  if (property.isError) {
    return (
      <InlineAlert
        tone="danger"
        title="Site configuration could not be loaded"
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => property.refetch()}
          >
            Retry
          </Button>
        }
      >
        The selected site may no longer be available in this organization.
      </InlineAlert>
    );
  }
  const canManage = workspace.data?.management?.is_administrator === true;
  const canEditModules =
    canManage && workspace.data?.management?.mode === "local";
  const permissions = workspacePermissions(workspace.data);
  const grants = permissions.length ? permissions : canManage ? ["*"] : [];
  const allowed = (permission: string) =>
    grants.some((grant) => {
      if (grant === "*") return true;
      if (grant.endsWith(".*"))
        return permission.startsWith(grant.slice(0, -1));
      return grant === permission;
    });
  const roleCatalogAccess = [
    "roles.list",
    "roles.create",
    "roles.update",
    "roles.delete",
    "roles.permissions",
  ].some(allowed);
  const importableModels: OrganizationImportModel[] = [
    ...(allowed("places.create")
      ? (["properties", "units"] as OrganizationImportModel[])
      : []),
    ...(allowed("parties.create") && allowed("place_relationships.create")
      ? (["parties"] as OrganizationImportModel[])
      : []),
  ];
  const tabs = [
    ["general", "General"],
    ["gates", "Gates & checkpoints"],
    ["access", "Checkpoint rules"],
    ["roles", "Roles & permissions"],
    ["operations", "Operational settings"],
    ["policies", "Policies"],
    ["notifications", "Notifications"],
  ].filter(([id]) => {
    if (id === "gates") return allowed("gates.list");
    if (id === "access") return allowed("checkpoint_events.list");
    if (id === "roles") return roleCatalogAccess;
    if (id === "operations") return allowed("places.update");
    if (id === "policies") return allowed("places.show");
    if (id === "notifications") return allowed("places.update");
    return true;
  }) as Array<
    [
      (
        | "general"
        | "gates"
        | "access"
        | "roles"
        | "operations"
        | "policies"
        | "notifications"
      ),
      string,
    ]
  >;

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Site administration"
        title={property.data.name}
        description="Configure the operating capabilities and site-wide defaults used throughout this workspace."
        secondaryActions={
          importableModels.length > 0 ? (
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import
            </Button>
          ) : undefined
        }
      />

      <div className="xl:hidden">
        <label
          htmlFor="site-configuration-section"
          className="mb-1.5 block text-xs font-semibold text-[var(--vms-ink-muted)]"
        >
          Configuration section
        </label>
        <select
          id="site-configuration-section"
          aria-label="Configuration section"
          value={activeTab}
          onChange={(event) =>
            setActiveTab(event.target.value as typeof activeTab)
          }
          className={fieldControlClassName}
        >
          {tabs.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <nav
        aria-label="Site configuration sections"
        className="hidden overflow-x-auto border-b border-[var(--vms-line)] xl:block"
      >
        <div className="flex min-w-max gap-1 px-1">
          {tabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={activeTab === id ? "page" : undefined}
              onClick={() => setActiveTab(id)}
              className={[
                "relative min-h-11 px-3 text-sm font-semibold",
                activeTab === id
                  ? "text-[var(--vms-ink)] after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-[var(--vms-active-accent)]"
                  : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)]",
              ].join(" ")}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {activeTab === "general" ? (
        <div className="space-y-5">
          <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
            <h2 className="text-lg font-semibold">General details</h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">Name</dt>
                <dd className="mt-1 font-semibold">{property.data.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">Address</dt>
                <dd className="mt-1 font-semibold">
                  {property.data.address || "No address recorded"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">
                  Hierarchy
                </dt>
                <dd className="mt-1 font-semibold">
                  {property.data.parent_site_id ? "Child Site" : "Root Site"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--vms-ink-muted)]">
                  Operating context
                </dt>
                <dd className="mt-1 font-semibold">
                  {humanize(property.data.use_case)}
                </dd>
              </div>
            </dl>
            <Button className="mt-5" variant="outline" asChild>
              <Link href="/admin/site/configuration">
                Edit property details
              </Link>
            </Button>
          </section>
          <section className="space-y-5 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
            <div>
              <h2 className="text-lg font-semibold">Site images</h2>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                Brand and gallery images for this Site. Images marked public can
                appear on its booking page.
              </p>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <AttachmentManager
                entityType="site"
                entityId={property.data.id}
                category="logo"
                variant="single"
                title="Site logo"
                allowCrop
                aspect="wide"
              />
              <AttachmentManager
                entityType="site"
                entityId={property.data.id}
                category="cover"
                variant="single"
                title="Cover image"
                allowCrop
                aspect="wide"
              />
            </div>
            <AttachmentManager
              entityType="site"
              entityId={property.data.id}
              category="gallery"
              variant="gallery"
              title="Site gallery"
            />
          </section>
        </div>
      ) : null}

      {activeTab === "gates" ? (
        <ConfigurationLinkCard
          icon={ShieldCheck}
          title="Gates & checkpoints"
          description="Create checkpoints, configure each gate's parent dependency, assign operators and inspect the dependency map."
          href="/admin/gates"
          action="Open Gates Management"
        />
      ) : null}

      {activeTab === "access" ? (
        <ConfigurationLinkCard
          icon={CalendarClock}
          title="Checkpoint rules"
          description="Gate direction, schedules, credential types, re-entry and offline behavior are configured on each checkpoint. Passage decisions remain server-owned."
          href="/admin/gates"
          action="Configure checkpoint rules"
        />
      ) : null}

      {activeTab === "roles" ? (
        <SiteRolesPanel
          siteId={property.data.id}
          canList={allowed("roles.list")}
          canCreate={allowed("roles.create")}
          canUpdate={allowed("roles.update")}
          canDelete={allowed("roles.delete")}
          canEditPermissions={allowed("roles.permissions")}
          canManageAdmins={allowed("admins.list")}
        />
      ) : null}

      {activeTab === "operations" ? (
        <SiteModulesPanel
          siteId={property.data.id}
          siteName={property.data.name}
          canEdit={canEditModules}
        />
      ) : null}

      {activeTab === "policies" ? (
        <SitePoliciesPanel siteId={property.data.id} canEdit={canEditModules} />
      ) : null}

      {activeTab === "notifications" ? (
        <NotificationSettingsPanel
          property={property.data}
          canEdit={canEditModules}
        />
      ) : null}

      {importableModels.length > 0 ? (
        <ImportModelsDrawer
          isOpen={importOpen}
          onClose={() => setImportOpen(false)}
          scope="site"
          siteId={property.data.id}
          models={importableModels}
        />
      ) : null}
    </main>
  );
}

const notificationOptions: Array<{
  key: keyof SiteNotificationSettings;
  label: string;
  description: string;
}> = [
  {
    key: "maintenance_updates",
    label: "Maintenance updates",
    description: "Assignment, scheduling, resolution and closure changes.",
  },
  {
    key: "resident_announcements",
    label: "Resident announcements",
    description: "Publication of Site notices and resident communication.",
  },
  {
    key: "emergency_alerts",
    label: "Emergency alerts",
    description: "Incident triggers, acknowledgements and resolutions.",
  },
  {
    key: "visitor_arrivals",
    label: "Visitor arrivals",
    description: "Invitation approvals and checkpoint arrival events.",
  },
  {
    key: "weekly_operations_summary",
    label: "Weekly operations summary",
    description: "A weekly digest of unresolved work and operating activity.",
  },
];

function NotificationSettingsPanel({
  property,
  canEdit,
}: {
  property: SiteDetail;
  canEdit: boolean;
}) {
  const client = useQueryClient();
  const [values, setValues] = useState<SiteNotificationSettings>(
    property.notification_settings,
  );
  const isDirty = notificationOptions.some(
    (option) => values[option.key] !== property.notification_settings[option.key],
  );
  const save = useMutation({
    mutationFn: () =>
      sitesApi.update(property.id, { notification_settings: values }),
    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: ["site-configuration-site", property.id],
      });
    },
  });

  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <Bell className="h-6 w-6" aria-hidden="true" />
      <h2 className="mt-4 text-lg font-semibold">Site notifications</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
        Choose which Site operations can produce communication for its
        administrators and residents. Organization-wide integration delivery
        remains controlled from Organization settings.
      </p>
      <form
        className="mt-5"
        aria-busy={save.isPending}
        onSubmit={(event) => {
          event.preventDefault();
          if (canEdit && isDirty && !save.isPending) save.mutate();
        }}
      >
        <div className="divide-y divide-[var(--vms-line)] rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
          {notificationOptions.map((option) => (
            <div key={option.key} className="p-2 sm:px-4">
              <Checkbox
                id={`site-notification-${option.key}`}
                label={option.label}
                description={option.description}
                checked={values[option.key]}
                disabled={!canEdit || save.isPending}
                className="mt-0.5"
                onChange={(event) => {
                  save.reset();
                  setValues((current) => ({
                    ...current,
                    [option.key]: event.target.checked,
                  }));
                }}
              />
            </div>
          ))}
        </div>
        {save.isError ? (
          <p role="alert" className="mt-4 text-sm text-[var(--vms-danger)]">
            Notification preferences could not be saved. Try again.
          </p>
        ) : save.isSuccess ? (
          <p role="status" className="mt-4 text-sm text-[var(--vms-success)]">
            Notification preferences saved.
          </p>
        ) : null}
        <Button
          className="mt-5 min-h-11"
          type="submit"
          disabled={!canEdit || !isDirty}
          isLoading={save.isPending}
        >
          Save notification preferences
        </Button>
      </form>
    </section>
  );
}

function ConfigurationLinkCard({
  icon: Icon,
  title,
  description,
  href,
  action,
}: {
  icon: typeof ShieldCheck;
  title: string;
  description: string;
  href: string;
  action: string;
}) {
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <Icon className="h-6 w-6" aria-hidden="true" />
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
        {description}
      </p>
      <Link
        href={href}
        className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--vms-action)] underline-offset-4 hover:underline"
      >
        {action}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </section>
  );
}
