"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Building2, ShieldCheck } from "lucide-react";

import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { DomainModuleBoundary } from "@/features/modules/DomainModuleBoundary";
import { useAdminProfile } from "@/hooks/use-admin";
import { hasAdminPermission } from "@/lib/permissions";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import { CommercialModuleNav } from "./CommercialModuleNav";

export function useCommercialAccess() {
  const profile = useAdminProfile();
  const organization = useAppStore((state) => state.organization);
  const selectedProperty = useAppStore((state) => state.selectedProperty);
  const user = useAuthStore((state) => state.user);
  const can = (permission: string) =>
    hasAdminPermission(profile.data, permission);

  return {
    profile,
    organization,
    selectedProperty,
    contextKey: `${organization?.id || "organization"}:${user?.id || "user"}`,
    canManageInventory: can("places.create") || can("places.update"),
    canManagePeople: can("place_relationships.create") || can("parties.create"),
    canManageFinance: can("charges.create") || can("charges.update"),
    canManageAccess:
      can("place_relationships.create") || can("visit_authorizations.approve"),
    canManageMaintenance:
      can("maintenance.manage") || can("places.update") || can("places.create"),
  };
}

export function CommercialShell({
  moduleKey = "commercial",
  moduleLabel = "Commercial operations",
  title,
  description,
  primaryAction,
  children,
}: {
  moduleKey?: "commercial" | "billing" | "access_control" | "maintenance";
  moduleLabel?: string;
  title: string;
  description: string;
  primaryAction?: ReactNode;
  children: ReactNode;
}) {
  const {
    profile,
    organization,
    selectedProperty,
    contextKey,
    canManageInventory,
  } = useCommercialAccess();

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--vms-coral)]" />
            Commercial operations
          </span>
        }
        title={title}
        description={description}
        metadata={
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--vms-ink-muted)]">
            <Badge variant="neutral">
              {organization?.name || "Organization"}
            </Badge>
            {selectedProperty ? (
              <Badge variant="neutral">
                <Building2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                {selectedProperty.name}
              </Badge>
            ) : (
              <Badge variant="warning">No property selected</Badge>
            )}
            <Badge variant="neutral">
              <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              {canManageInventory ? "Management access" : "Read-only access"}
            </Badge>
          </div>
        }
        primaryAction={primaryAction}
        secondaryActions={
          <Button asChild variant="outline">
            <Link href="/admin/properties">Property directory</Link>
          </Button>
        }
      />

      <CommercialModuleNav />

      {!selectedProperty ? (
        <PropertyContext contextKey={contextKey} />
      ) : (
        <DomainModuleBoundary moduleKey={moduleKey} moduleLabel={moduleLabel}>
          {profile.isError ? (
            <section
              role="alert"
              className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-5 text-sm text-[var(--vms-danger)]"
            >
              <p className="font-semibold">
                Commercial permissions are unavailable.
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
        </DomainModuleBoundary>
      )}
    </main>
  );
}

function PropertyContext({ contextKey }: { contextKey: string }) {
  const selectedProperty = useAppStore((state) => state.selectedProperty);
  const setSelectedProperty = useAppStore((state) => state.setSelectedProperty);
  const value: FacetItem | null = selectedProperty
    ? {
        value: selectedProperty.id,
        label: selectedProperty.name,
        disabled: false,
        meta: { kind: "site", slug: "", parent_id: null },
      }
    : null;

  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:p-7">
      <h2 className="text-lg font-semibold">Choose a commercial property</h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
        Offices, shops, tenant relationships, leases, charges and access are
        scoped to the property selected in the workspace.
      </p>
      <div className="mt-5 max-w-xl">
        <FacetPicker
          facet="places"
          label="Commercial property"
          value={value}
          contextKey={contextKey}
          onChange={(item) =>
            setSelectedProperty(
              item ? { id: item.value, name: item.label } : null,
            )
          }
        />
      </div>
    </section>
  );
}
