"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Mail,
  UsersRound,
  WalletCards,
  FileText,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  PartyOperationsTab,
  type PartyOperationSection,
} from "@/features/party-profile/PartyOperationsTab";
import { leasesApi } from "@/features/leases/api";
import { humanize, initials } from "@/lib/strings";
import { parseApiError } from "@/lib/error-utils";

import { residentialApi } from "./api";
import { ResidentOverview, ResidentSiteContext } from "./ResidentProfilePanels";
import { ResidentCharges, ResidentLeases } from "./ResidentFinancialPanels";
import { ResidentialShell, useResidentialAccess } from "./ResidentialShell";

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "site", label: "Site & occupancy" },
  { id: "invitations", label: "Invitations" },
  { id: "movements", label: "Movements" },
  { id: "service-requests", label: "Service requests" },
  { id: "maintenance", label: "Maintenance" },
  { id: "documents", label: "Documents" },
  { id: "charges", label: "Charges" },
  { id: "lease", label: "Lease" },
] as const;

type ResidentTab = (typeof tabs)[number]["id"];

function tabFromUrl(): ResidentTab {
  if (typeof window === "undefined") return "overview";
  const value = new URL(window.location.href).searchParams.get("tab");
  return tabs.some((tab) => tab.id === value)
    ? (value as ResidentTab)
    : "overview";
}

function updateTabQuery(tab: ResidentTab) {
  const url = new URL(window.location.href);
  url.searchParams.set("tab", tab);
  window.history.pushState({}, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function statusTone(status: string) {
  if (status === "active") return "success" as const;
  if (status === "pending") return "warning" as const;
  if (status === "suspended") return "danger" as const;
  return "neutral" as const;
}

export function ResidentProfile({
  relationshipId,
}: {
  relationshipId: string;
}) {
  const {
    contextKey,
    selectedSite,
    profile,
    siteTimezone,
    canListFinance,
    canListLeases,
  } = useResidentialAccess();
  const [activeTab, setActiveTab] = useState<ResidentTab>("overview");
  useEffect(() => {
    const sync = () => setActiveTab(tabFromUrl());
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const relationship = useQuery({
    queryKey: ["residential", contextKey, "relationship", relationshipId],
    queryFn: () => residentialApi.relationship(relationshipId),
    enabled: Boolean(selectedSite?.id && relationshipId),
    retry: false,
  });
  const resident = relationship.data;
  const household = useQuery({
    queryKey: ["residential", contextKey, "household", resident?.place.id],
    queryFn: () =>
      residentialApi.relationships({
        place_id: resident!.place.id,
        status: "active",
      }),
    enabled: Boolean(resident && activeTab === "site"),
    retry: false,
  });
  const charges = useQuery({
    queryKey: [
      "residential",
      contextKey,
      "resident-charges",
      resident?.party.id,
      resident?.place.id,
    ],
    queryFn: residentialApi.chargeAssignments,
    enabled: Boolean(resident && activeTab === "charges" && canListFinance),
    retry: false,
    select: (assignments) =>
      assignments.filter(
        (item) =>
          item.target_place.id === resident?.place.id &&
          item.current_responsibility?.responsible_party.id ===
            resident?.party.id,
      ),
  });
  const leases = useQuery({
    queryKey: [
      "residential",
      contextKey,
      "resident-leases",
      resident?.party.id,
      resident?.place.id,
    ],
    queryFn: () =>
      leasesApi.list({
        party_id: resident!.party.id,
        place_id: resident!.place.id,
      }),
    enabled: Boolean(resident && activeTab === "lease" && canListLeases),
    retry: false,
    select: (result) => result.items,
  });

  const pageId = `resident-profile-${relationshipId}`;
  const selectTab = (tab: ResidentTab) => {
    setActiveTab(tab);
    updateTabQuery(tab);
  };
  const operationsTab = [
    "invitations",
    "movements",
    "service-requests",
    "maintenance",
    "documents",
  ].includes(activeTab);

  return (
    <ResidentialShell
      title="Resident profile"
      description="A site-scoped record of this resident, their occupancy and related operations."
    >
      <Link
        href="/admin/residential/occupancies"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to residents
      </Link>

      {relationship.isPending && !resident ? (
        <section
          role="status"
          aria-label="Loading resident details"
          className="space-y-4"
        >
          <Skeleton className="h-32 w-full rounded-[var(--vms-radius-surface)]" />
          <Skeleton className="h-12 w-full rounded-[var(--vms-radius-surface)]" />
          <Skeleton className="h-56 w-full rounded-[var(--vms-radius-surface)]" />
        </section>
      ) : null}
      {relationship.isError && !resident ? (
        <InlineAlert
          tone="danger"
          title="Resident details could not be loaded"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void relationship.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(relationship.error).message}
        </InlineAlert>
      ) : null}
      {relationship.isError && resident ? (
        <InlineAlert
          tone="warning"
          title="Showing saved resident details"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void relationship.refetch()}
            >
              Retry
            </Button>
          }
        >
          The latest Site-scoped refresh failed; the displayed record may be out
          of date.
        </InlineAlert>
      ) : null}

      {resident ? (
        <div className="space-y-5">
          <section
            aria-label="Resident snapshot"
            className="grid gap-5 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6"
          >
            <div className="flex min-w-0 items-center gap-4">
              <span
                aria-hidden="true"
                className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[var(--vms-surface-subtle)] text-lg font-semibold text-[var(--vms-ink)]"
              >
                {initials(resident.party.display_name)}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-xl font-semibold text-[var(--vms-ink)]">
                    {resident.party.display_name}
                  </h2>
                  <StatusBadge tone={statusTone(resident.status)}>
                    {humanize(resident.status)}
                  </StatusBadge>
                  {resident.party.is_active ? (
                    <StatusBadge tone="success">Account active</StatusBadge>
                  ) : (
                    <StatusBadge tone="neutral">Account inactive</StatusBadge>
                  )}
                </div>
                <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                  {selectedSite?.name || "Selected Site"} ·{" "}
                  {resident.place.name} · {humanize(resident.role)}
                </p>
                <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                  Resident relationship{" "}
                  {resident.status === "active"
                    ? "currently active"
                    : humanize(resident.status).toLowerCase()}
                </p>
              </div>
            </div>
            {resident.party.email ? (
              <a
                href={`mailto:${resident.party.email}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 text-sm font-medium"
              >
                <Mail className="size-4" aria-hidden="true" /> Contact resident
              </a>
            ) : null}
          </section>

          <div className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
            <div
              role="tablist"
              aria-label="Resident profile sections"
              className="flex overflow-x-auto border-b border-[var(--vms-line)] px-2 pt-2"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  id={`${pageId}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={pageId}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => selectTab(tab.id)}
                  className={`min-h-11 shrink-0 border-b-2 px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)] ${activeTab === tab.id ? "border-[var(--vms-coral)] text-[var(--vms-ink)]" : "border-transparent text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]"}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div
              id={pageId}
              role="tabpanel"
              tabIndex={0}
              aria-labelledby={`${pageId}-tab-${activeTab}`}
              className="p-4 sm:p-6"
            >
              {activeTab === "overview" ? (
                <ResidentOverview
                  resident={resident}
                  siteName={selectedSite?.name || "Selected Site"}
                  timezone={siteTimezone}
                />
              ) : activeTab === "site" ? (
                <ResidentSiteContext
                  resident={resident}
                  siteName={selectedSite?.name || "Selected Site"}
                  timezone={siteTimezone}
                  household={household.data?.items ?? []}
                  isLoading={household.isPending}
                  isError={household.isError}
                  onRetry={() => void household.refetch()}
                />
              ) : operationsTab ? (
                <PartyOperationsTab
                  section={activeTab as PartyOperationSection}
                  partyId={resident.party.id}
                  partyName={resident.party.display_name}
                  siteId={selectedSite?.id ?? null}
                  contextKey={contextKey}
                  siteTimezone={siteTimezone}
                  domain="residential"
                  placeIds={[resident.place.id]}
                />
              ) : activeTab === "charges" ? (
                <ResidentCharges
                  items={charges.data ?? []}
                  allowed={canListFinance}
                  isLoading={charges.isPending}
                  isError={charges.isError}
                  onRetry={() => void charges.refetch()}
                />
              ) : (
                <ResidentLeases
                  items={leases.data ?? []}
                  allowed={canListLeases}
                  isLoading={leases.isPending}
                  isError={leases.isError}
                  onRetry={() => void leases.refetch()}
                  timezone={siteTimezone}
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </ResidentialShell>
  );
}
