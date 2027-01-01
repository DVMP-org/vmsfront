"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Activity,
  Bell,
  Building2,
  CalendarClock,
  KeyRound,
  LockKeyhole,
  Settings2,
  ShieldCheck,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";
import { SelectControl, fieldControlClassName } from "@/components/ui/form/Field";
import { LocationSummary } from "@/features/location/LocationSummary";
import { Checkbox } from "@/components/ui/Checkbox";
import { PageHeader } from "@/components/ui/PageHeader";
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
import { useUrlQuerySync } from "@/hooks/use-url-query-sync";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  SiteCredentialPrefixes,
  SiteDetail,
  SiteNotificationSettings,
} from "@/features/sites/api";
import PageLoader from "@/components/ui/PageLoader";

type SiteConfigTab =
  | "general"
  | "gates"
  | "access"
  | "roles"
  | "operations"
  | "credentials"
  | "policies"
  | "notifications";

const SITE_CONFIG_TABS: Array<{
  id: SiteConfigTab;
  label: string;
  icon: typeof Building2;
}> = [
  { id: "general", label: "General", icon: Building2 },
  { id: "operations", label: "Operations", icon: Activity },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "gates", label: "Gates & checkpoints", icon: ShieldCheck },
  { id: "access", label: "Checkpoint rules", icon: CalendarClock },
  { id: "credentials", label: "Credential prefixes", icon: KeyRound },
  { id: "roles", label: "Roles & permissions", icon: LockKeyhole },
  { id: "policies", label: "Policies", icon: Settings2 },
];

export function SiteConfiguration() {
  const { initializeFromUrl, syncToUrl } = useUrlQuerySync({
    config: { tab: { defaultValue: "general" } },
  });
  const [activeTab, setActiveTab] = useState<SiteConfigTab>(() => {
    const requested = initializeFromUrl("tab") as SiteConfigTab;
    return SITE_CONFIG_TABS.some(({ id }) => id === requested)
      ? requested
      : "general";
  });
  const selectTab = (id: SiteConfigTab) => {
    setActiveTab(id);
    syncToUrl({ tab: id });
  };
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
  const visibleTabs = SITE_CONFIG_TABS.filter(({ id }) => {
    if (id === "gates") return allowed("gates.list");
    if (id === "access") return allowed("checkpoint_events.list");
    if (id === "roles") return roleCatalogAccess;
    if (id === "operations") return allowed("places.update");
    if (id === "credentials") return canManage;
    if (id === "policies") return allowed("places.show");
    if (id === "notifications") return allowed("places.update");
    return true;
  });
  const selectedConfig =
    visibleTabs.find(({ id }) => id === activeTab) ?? visibleTabs[0];
  const selectedTab = selectedConfig.id;
  const SelectedIcon = selectedConfig.icon;

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Site administration"
        title="Site configuration"
        description={`Configure the operating capabilities and site-wide defaults used across ${property.data.name}.`}
        secondaryActions={
          importableModels.length > 0 ? (
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import
            </Button>
          ) : undefined
        }
      />

      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:flex-row sm:items-end sm:justify-between">
          <label
            htmlFor="site-config-section"
            className="grid w-full max-w-sm gap-1.5 text-xs font-medium text-[var(--vms-ink-muted)]"
          >
            Site section
            <SelectControl
              id="site-config-section"
              value={selectedTab}
              onChange={(event) =>
                selectTab(event.target.value as SiteConfigTab)
              }
              className="min-w-56"
            >
              {visibleTabs.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </SelectControl>
          </label>
          <p className="flex items-center gap-2 text-xs leading-5 text-[var(--vms-ink-muted)] sm:justify-end">
            <SelectedIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            Showing {selectedConfig.label} settings for {property.data.name}.
          </p>
        </div>

        <div
          id="site-config-panel"
          role="region"
          aria-label={`${selectedConfig.label} settings`}
          tabIndex={0}
          className="min-w-0 space-y-5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          {selectedTab === "general" ? (
            <div className="space-y-5">
              <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
                <h3 className="text-base font-semibold">Site details</h3>
                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
                  <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">
                      Name
                    </dt>
                    <dd className="mt-1 font-semibold">{property.data.name}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">
                      Address
                    </dt>
                    <dd className="mt-1 font-semibold">
                      {property.data.address || "No address recorded"}
                      <LocationSummary location={property.data.location} />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">
                      Hierarchy
                    </dt>
                    <dd className="mt-1 font-semibold">
                      {property.data.parent_site_id
                        ? "Child Site"
                        : "Root Site"}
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
                  <div>
                    <dt className="text-xs text-[var(--vms-ink-muted)]">
                      Status
                    </dt>
                    <dd
                      className={[
                        "mt-1 font-semibold",
                        property.data.is_active
                          ? "text-[var(--vms-success)]"
                          : "text-[var(--vms-danger)]",
                      ].join(" ")}
                    >
                      {property.data.is_active ? "Active" : "Inactive"}
                    </dd>
                  </div>
                </dl>
              </section>
              <section className="space-y-5 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
                <div>
                  <h3 className="text-base font-semibold">Site images</h3>
                  <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                    Brand and gallery images for this Site. Images marked public
                    can appear on its booking page.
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

          {selectedTab === "gates" ? (
            <ConfigurationLinkCard
              icon={ShieldCheck}
              title="Gates & checkpoints"
              description="Create checkpoints, configure each gate's parent dependency, assign operators and inspect the dependency map."
              href="/admin/gates"
              action="Open gates"
            />
          ) : null}

          {selectedTab === "access" ? (
            <ConfigurationLinkCard
              icon={CalendarClock}
              title="Checkpoint rules"
              description="Set gate direction, schedules, accepted credentials, re-entry and offline behavior on the checkpoint. Passage decisions remain server-owned."
              href="/admin/gates"
              action="Open checkpoints"
            />
          ) : null}

          {selectedTab === "roles" ? (
            <div className="space-y-10">
              <SiteRolesPanel
                siteId={property.data.id}
                audience="admin"
                canList={allowed("roles.list")}
                canCreate={allowed("roles.create")}
                canUpdate={allowed("roles.update")}
                canDelete={allowed("roles.delete")}
                canEditPermissions={allowed("roles.permissions")}
                canManageAdmins={allowed("admins.list")}
              />
              <SiteRolesPanel
                siteId={property.data.id}
                audience="employee"
                canList={allowed("roles.list")}
                canCreate={allowed("roles.create")}
                canUpdate={allowed("roles.update")}
                canDelete={allowed("roles.delete")}
                canEditPermissions={allowed("roles.permissions")}
                canManageAdmins={allowed("employees.list")}
              />
            </div>
          ) : null}

          {selectedTab === "operations" ? (
            <SiteModulesPanel
              siteId={property.data.id}
              siteName={property.data.name}
              canEdit={canEditModules}
            />
          ) : null}

          {selectedTab === "credentials" ? (
            <CredentialPrefixSettingsPanel
              property={property.data}
              canEdit={allowed("places.update")}
            />
          ) : null}

          {selectedTab === "policies" ? (
            <SitePoliciesPanel
              siteId={property.data.id}
              canEdit={canEditModules}
            />
          ) : null}

          {selectedTab === "notifications" ? (
            <NotificationSettingsPanel
              property={property.data}
              canEdit={canEditModules}
            />
          ) : null}
        </div>

        {importableModels.length > 0 ? (
          <ImportModelsDrawer
            isOpen={importOpen}
            onClose={() => setImportOpen(false)}
            scope="site"
            siteId={property.data.id}
            models={importableModels}
          />
        ) : null}
      </div>
    </main>
  );
}

function CredentialPrefixSettingsPanel({
  property,
  canEdit,
}: {
  property: SiteDetail;
  canEdit: boolean;
}) {
  const client = useQueryClient();
  const [values, setValues] = useState<SiteCredentialPrefixes>(
    property.credential_prefixes,
  );
  const [error, setError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<
    Partial<Record<keyof SiteCredentialPrefixes, string>>
  >({});
  const keys = [
    "invitation",
    "party_badge",
    "contractor_permit",
    "employee_badge",
  ] as const;
  const labels: Record<
    keyof SiteCredentialPrefixes,
    { title: string; description: string }
  > = {
    invitation: {
      title: "Visitor invitation",
      description: "Used on new invitation IDs and visitor passes.",
    },
    party_badge: {
      title: "Party badge",
      description: "Used when issuing a badge QR credential at this Site.",
    },
    contractor_permit: {
      title: "Contractor permit",
      description: "Used for new contractor permit references.",
    },
    employee_badge: {
      title: "Employee badge",
      description: "Used when issuing a checkpoint badge to a Site employee.",
    },
  };
  const examples: Record<keyof SiteCredentialPrefixes, string> = {
    invitation: "123456",
    party_badge: "ABCD-EFGH-JKLMNP",
    contractor_permit: "A1B2C3D4E5F6",
    employee_badge: "ABCD-EFGH-JKLMNP",
  };
  const dirty = keys.some(
    (key) => values[key] !== property.credential_prefixes[key],
  );
  const formatError = (key: keyof SiteCredentialPrefixes) => {
    if (!dirty || values[key] === property.credential_prefixes[key]) {
      return undefined;
    }
    if (!/^[A-Z][A-Z0-9]{1,7}$/.test(values[key])) {
      return "Use 2–8 characters, begin with a letter, and use only uppercase letters and numbers.";
    }
    if (keys.some((other) => other !== key && values[other] === values[key])) {
      return "Each prefix must be unique.";
    }
    return undefined;
  };
  const fieldError = (key: keyof SiteCredentialPrefixes) =>
    formatError(key) || serverFieldErrors[key];
  const valid = !keys.some((key) => formatError(key));
  const save = useMutation({
    mutationFn: () =>
      sitesApi.update(property.id, { credential_prefixes: values }),
    onSuccess: async () => {
      setError(null);
      setServerFieldErrors({});
      await client.invalidateQueries({
        queryKey: ["site-configuration-site", property.id],
      });
    },
    onError: (cause) => {
      const parsed = parseApiError(cause);
      const nextFieldErrors: Partial<
        Record<keyof SiteCredentialPrefixes, string>
      > = {};
      let hasUnmapped = false;
      for (const [field, message] of Object.entries(parsed.fieldErrors)) {
        const key = keys.find(
          (candidate) =>
            field === candidate ||
            field === `credential_prefixes.${candidate}`,
        );
        if (key) nextFieldErrors[key] = message;
        else hasUnmapped = true;
      }
      setServerFieldErrors(nextFieldErrors);
      setError(
        Object.keys(parsed.fieldErrors).length === 0 || hasUnmapped
          ? parsed.message
          : null,
      );
    },
  });
  useEffect(() => {
    setValues(property.credential_prefixes);
    setServerFieldErrors({});
  }, [property.id, property.credential_prefixes]);
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <p className="max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
        Set the prefixes for newly issued invitations, Party badges, contractor
        permits and employee badges. Existing codes remain valid.
      </p>
      {!canEdit ? (
        <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
          You can view these formats, but your Site permissions do not allow
          changes.
        </p>
      ) : null}
      <div className="mt-4 divide-y divide-[var(--vms-line)] border-y border-[var(--vms-line)]">
        {keys.map((key) => {
          const errorId = `credential-prefix-${key}-error`;
          const keyError = fieldError(key);
          const inputId = `credential-prefix-${key}`;
          return (
          <label
            key={key}
            htmlFor={inputId}
            className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(180px,240px)] sm:items-center"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold">
                {labels[key].title}
              </span>
              <span className="mt-1 block text-xs leading-5 text-[var(--vms-ink-muted)]">
                {labels[key].description}
              </span>
              <span className="mt-1 block font-mono text-xs text-[var(--vms-ink-muted)]">
                Example: {values[key] || "INV"}-{examples[key]}
              </span>
            </span>
            <span className="block">
              <input
                id={inputId}
                aria-label={`${labels[key].title} prefix`}
                aria-invalid={keyError ? true : undefined}
                aria-describedby={keyError ? errorId : undefined}
                value={values[key]}
                maxLength={8}
                disabled={!canEdit || save.isPending}
                onChange={(event) => {
                  setError(null);
                  save.reset();
                  setServerFieldErrors((current) => {
                    if (!current[key]) return current;
                    const next = { ...current };
                    delete next[key];
                    return next;
                  });
                  setValues((current) => ({
                    ...current,
                    [key]: event.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, ""),
                  }));
                }}
                className={`${fieldControlClassName} font-mono font-bold tracking-wider`}
              />
              <ErrorMessage id={errorId} error={keyError} />
            </span>
          </label>
          );
        })}
      </div>
      {error ? (
        <InlineAlert tone="danger" className="mt-4" onDismiss={() => setError(null)}>
          {error}
        </InlineAlert>
      ) : null}
      {save.isSuccess && !dirty ? (
        <p role="status" className="mt-4 text-sm text-[var(--vms-success)]">
          Credential prefixes saved.
        </p>
      ) : null}
      <div className="mt-5 flex justify-end border-t border-[var(--vms-line)] pt-4">
        <Button
          disabled={!canEdit || !dirty || !valid || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : "Save prefixes"}
        </Button>
      </div>
    </section>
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
    (option) =>
      values[option.key] !== property.notification_settings[option.key],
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
  const parsedSaveError = save.isError ? parseApiError(save.error) : null;
  const optionKeys = notificationOptions.map((option) => option.key);
  const notificationFieldErrors: Partial<
    Record<keyof SiteNotificationSettings, string>
  > = {};
  let hasUnmappedNotificationError = false;
  for (const [field, message] of Object.entries(
    parsedSaveError?.fieldErrors ?? {},
  )) {
    const key = field.startsWith("notification_settings.")
      ? field.slice("notification_settings.".length)
      : field;
    if (optionKeys.includes(key as keyof SiteNotificationSettings)) {
      notificationFieldErrors[key as keyof SiteNotificationSettings] = message;
    } else {
      hasUnmappedNotificationError = true;
    }
  }
  const notificationFormError =
    parsedSaveError &&
    (Object.keys(parsedSaveError.fieldErrors).length === 0 ||
      hasUnmappedNotificationError)
      ? parsedSaveError.message
      : null;

  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <h3 className="text-base font-semibold">Notification preferences</h3>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
        Choose which Site operations can produce communication for its
        administrators and residents. Organization-wide integration delivery
        remains controlled from Organization settings.
      </p>
      {!canEdit ? (
        <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
          These preferences are read-only for your current Site access.
        </p>
      ) : null}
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
            <div key={option.key} className="px-3 py-1 sm:px-4">
              <Checkbox
                id={`site-notification-${option.key}`}
                label={option.label}
                description={option.description}
                checked={values[option.key]}
                disabled={!canEdit || save.isPending}
                error={notificationFieldErrors[option.key]}
                compact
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
        {notificationFormError ? (
          <InlineAlert tone="danger" className="mt-4">
            {notificationFormError}
          </InlineAlert>
        ) : save.isSuccess ? (
          <p role="status" className="mt-4 text-sm text-[var(--vms-success)]">
            Notification preferences saved.
          </p>
        ) : null}
        <div className="sticky bottom-0 z-10 -mx-5 mt-4 flex justify-end border-t border-[var(--vms-line)] bg-[var(--vms-surface)] px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button
            className="min-h-11 w-full sm:w-auto"
            type="submit"
            disabled={!canEdit || !isDirty}
            isLoading={save.isPending}
          >
            Save notification preferences
          </Button>
        </div>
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
    <section className="flex flex-col gap-4 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:flex-row sm:items-center sm:p-5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] text-[var(--vms-ink)]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-[var(--vms-ink)]">
          {title}
        </h3>
        <p className="mt-1 max-w-3xl text-sm leading-5 text-[var(--vms-ink-muted)]">
          {description}
        </p>
      </div>
      <Button asChild variant="outline" className="shrink-0">
        <Link href={href}>
          {action}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </Button>
    </section>
  );
}
