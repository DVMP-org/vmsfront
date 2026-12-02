"use client";

import type { QueryContext } from "@/lib/query-keys";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";

import { SitePicker } from "@/components/sites/SitePicker";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { useAppStore } from "@/store/app-store";
import { useSiteAccess } from "@/features/context/use-site-access";

export function useResidentialAccess() {
  const access = useSiteAccess();
  const organization = useAppStore((state) => state.organization);
  const selectedSite = useAppStore((state) => state.selectedSite);
  const can = access.allowed;

  return {
    profile: access.workspace,
    organization,
    selectedSite,
    siteTimezone: access.siteTimezone,
    contextKey: access.contextKey,
    canListUnits: can("places.list"),
    canCreateUnits: can("places.create"),
    canManageUnits: can("places.create") || can("places.update"),
    canManagePeople: can("place_relationships.create"),
    canUpdateRelationships: can("place_relationships.update"),
    canManageFinance: can("charges.create") || can("charges.update"),
    canListFinance: can("charges.list"),
    canListLeases: can("leases.list"),
    canManageMaintenance:
      can("maintenance.manage") || can("places.update") || can("places.create"),
    canManageAnnouncements:
      can("announcements.create") ||
      can("forum_posts.create") ||
      can("places.update"),
    canManageVisitors:
      can("visit_authorizations.create") ||
      can("visit_authorizations.revoke"),
  };
}

export function ResidentialShell({
  title,
  description,
  primaryAction,
  children
}: {
  title: string;
  description: string;
  primaryAction?: ReactNode;
  children: ReactNode;
  showWorkspace?: boolean;
}) {
  const { profile, selectedSite, contextKey } = useResidentialAccess();

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">

      <PageHeader
        breadcrumbs={
          selectedSite ? (
            <Breadcrumbs
              className="mb-5"
              items={[
                {
                  label: "Property workspace",
                  href: "/?lobby=1",
                },
                { label: selectedSite.name },
                { label: title },
              ]}
            />
          ) : undefined
        }
        title={title}
        description={description}
        className="border-0 pb-0"
        primaryAction={primaryAction}
      />

      {!selectedSite ? (
        <PropertyContext contextKey={contextKey} />
      ) : profile.isError ? (
        <section
          role="alert"
          className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-5 text-sm text-[var(--vms-danger)]"
        >
          <p className="font-semibold">
            Residential permissions are unavailable.
          </p>
          <Button
            className="mt-3"
            variant="outline"
            onClick={() => profile.refetch()}
          >
            Retry permissions
          </Button>
        </section>
      ) : (
        children
      )}
    </main>
  );
}

function PropertyContext({
  contextKey: _contextKey,
}: {
  contextKey: QueryContext;
}) {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const setSelectedSite = useAppStore((state) => state.setSelectedSite);
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-7">
      <h2 className="text-lg font-semibold">Choose a residential property</h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
        Units, households, leases, charges, requests and announcements are
        scoped to the property selected in the workspace.
      </p>
      <div className="mt-5 max-w-xl">
        <SitePicker
          label="Residential property"
          value={selectedSite}
          onChange={setSelectedSite}
        />
      </div>
    </section>
  );
}
