"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ClipboardList,
  FileCheck2,
  KeyRound,
  Waypoints,
  Wrench,
} from "lucide-react";

import { InlineAlert } from "@/components/ui/InlineAlert";
import { checkpointsApi } from "@/features/checkpoints/api";
import { useSiteAccess } from "@/features/context/use-site-access";
import { documentsApi } from "@/features/documents/api";
import { hospitalityApi } from "@/features/hospitality/api";
import type { GuestServiceRequest } from "@/features/hospitality/contracts";
import { invitationRegisterApi } from "@/features/invitation-register/api";
import type { VisitAuthorization } from "@/features/access-journey/api";
import {
  maintenanceApi,
  type MaintenanceRequest,
} from "@/features/maintenance/api";

import {
  DocumentRows,
  EmptyActivity,
  InvitationRows,
  MaintenanceRows,
  MovementRows,
  ServiceRequestRows,
} from "./PartyOperationsPanels";

export type PartyOperationSection =
  | "invitations"
  | "movements"
  | "service-requests"
  | "maintenance"
  | "documents";

const titles: Record<PartyOperationSection, string> = {
  invitations: "Invitations",
  movements: "Movements",
  "service-requests": "Service requests",
  maintenance: "Maintenance",
  documents: "Documents",
};

async function allInvitations(siteId: string, partyId: string) {
  const first = await invitationRegisterApi.list({
    status: "all",
    page: 1,
    pageSize: 100,
    site_id: siteId,
  });
  const pages = await Promise.all(
    Array.from({ length: Math.max(0, first.total_pages - 1) }, (_, index) =>
      invitationRegisterApi.list({
        status: "all",
        page: index + 2,
        pageSize: 100,
        site_id: siteId,
      }),
    ),
  );
  return [first, ...pages]
    .flatMap((page) => page.items)
    .filter((invitation) => invitation.host_party_id === partyId)
    .sort(
      (left, right) =>
        Date.parse(right.requested_at) - Date.parse(left.requested_at),
    );
}

export function PartyOperationsTab({
  section,
  partyId,
  partyName,
  siteId,
  contextKey,
  siteTimezone,
  domain,
  placeIds,
}: {
  section: PartyOperationSection;
  partyId: string;
  partyName: string;
  siteId: string | null;
  contextKey: string;
  siteTimezone?: string | null;
  domain: "residential" | "hospitality";
  placeIds: string[];
}) {
  const access = useSiteAccess();
  const enabled = Boolean(siteId);
  const canInvite = access.allowed("visit_authorizations.list");
  const canMove = access.isAdministrator;
  const canRequests =
    domain === "hospitality"
      ? access.allowed("hospitality_stays.list")
      : access.allowed("maintenance.list");
  const canMaintenance = access.allowed("maintenance.list");
  const canDocuments = access.allowed("documents.list");

  const invitations = useQuery({
    queryKey: ["party-profile", contextKey, partyId, "invitations"],
    queryFn: () => allInvitations(siteId!, partyId),
    enabled: enabled && canInvite && section === "invitations",
    retry: false,
  });
  const movements = useQuery({
    queryKey: ["party-profile", contextKey, partyId, "movements"],
    queryFn: () =>
      checkpointsApi.accessEvents({
        party_id: partyId,
        page: 1,
        page_size: 50,
        sort: "occurred_at:desc",
      }),
    enabled: enabled && canMove && section === "movements",
    retry: false,
  });
  const serviceRequests = useQuery({
    queryKey: ["party-profile", contextKey, partyId, "service-requests"],
    queryFn: async () => {
      if (domain === "hospitality") {
        return hospitalityApi.serviceRequests.list("all");
      }
      const result = await maintenanceApi.list({
        domain: "residential",
        page: 1,
        page_size: 100,
        place_id: placeIds[0],
      });
      return result.items.filter((item) => item.reported_by?.id === partyId);
    },
    enabled: enabled && canRequests && section === "service-requests",
    select: (items) =>
      items.filter((item: GuestServiceRequest | MaintenanceRequest) =>
        "party_id" in item
          ? item.party_id === partyId
          : item.reported_by?.id === partyId,
      ),
    retry: false,
  });
  const maintenance = useQuery({
    queryKey: ["party-profile", contextKey, partyId, "maintenance", placeIds],
    queryFn: async () => {
      const results = await Promise.all(
        placeIds.map((placeId) =>
          maintenanceApi.list({
            domain,
            page: 1,
            page_size: 100,
            place_id: placeId,
          }),
        ),
      );
      const byId = new Map<string, MaintenanceRequest>();
      results
        .flatMap((result) => result.items)
        .forEach((item) => byId.set(item.id, item));
      return [...byId.values()]
        .filter(
          (item) =>
            item.reported_by?.id === partyId ||
            placeIds.includes(item.place.id),
        )
        .sort(
          (left, right) =>
            Date.parse(right.created_at) - Date.parse(left.created_at),
        );
    },
    enabled:
      enabled &&
      canMaintenance &&
      section === "maintenance" &&
      placeIds.length > 0,
    retry: false,
  });
  const documents = useQuery({
    queryKey: ["party-profile", contextKey, siteId, partyId, "documents"],
    queryFn: () =>
      documentsApi.partyAcknowledgements(siteId!, partyId, {
        page: 1,
        page_size: 100,
      }),
    enabled: enabled && canDocuments && section === "documents",
    retry: false,
  });

  const heading = titles[section];
  const href =
    section === "invitations"
      ? "/admin/invitations"
      : section === "movements"
        ? "/admin/passages"
        : section === "service-requests"
          ? domain === "hospitality"
            ? "/admin/hospitality/service-requests"
            : "/admin/residential/maintenance"
          : section === "maintenance"
            ? domain === "hospitality"
              ? "/admin/hospitality/maintenance"
              : "/admin/residential/maintenance"
            : "/admin/documents";
  const icon =
    section === "invitations" ? (
      <KeyRound className="size-5" aria-hidden />
    ) : section === "movements" ? (
      <Waypoints className="size-5" aria-hidden />
    ) : section === "service-requests" ? (
      <ClipboardList className="size-5" aria-hidden />
    ) : section === "maintenance" ? (
      <Wrench className="size-5" aria-hidden />
    ) : (
      <FileCheck2 className="size-5" aria-hidden />
    );
  const permission =
    section === "invitations"
      ? canInvite
      : section === "movements"
        ? canMove
        : section === "service-requests"
          ? canRequests
          : section === "maintenance"
            ? canMaintenance
            : canDocuments;
  const query =
    section === "invitations"
      ? invitations
      : section === "movements"
        ? movements
        : section === "service-requests"
          ? serviceRequests
          : section === "maintenance"
            ? maintenance
            : documents;

  return (
    <section className="overflow-hidden rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <header className="flex flex-wrap items-center gap-3 border-b border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] px-4 py-4 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)] text-[var(--vms-action)]">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-[var(--vms-ink)]">
            {heading}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
            Records for {partyName} at the selected Site.
          </p>
        </div>
        <Link
          href={href}
          className="inline-flex min-h-10 items-center gap-1 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 text-xs font-semibold text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)]"
        >
          Open register <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </header>
      <div className="p-4 sm:p-5">
        {!permission ? (
          <InlineAlert tone="warning" title={`${heading} permission required`}>
            Your current Site role cannot view this resident’s{" "}
            {heading.toLowerCase()}.
          </InlineAlert>
        ) : section === "maintenance" && placeIds.length === 0 ? (
          <EmptyActivity message="No linked places are available for maintenance history." />
        ) : query.isPending ? (
          <p
            role="status"
            className="py-8 text-center text-sm text-[var(--vms-ink-muted)]"
          >
            Loading {heading.toLowerCase()}…
          </p>
        ) : query.isError ? (
          <InlineAlert
            tone="danger"
            title={`${heading} could not be loaded`}
            action={
              <button
                type="button"
                onClick={() => void query.refetch()}
                className="font-semibold underline"
              >
                Retry
              </button>
            }
          >
            The selected Site could not return records for this party.
          </InlineAlert>
        ) : section === "invitations" ? (
          <InvitationRows
            items={invitations.data ?? []}
            siteTimezone={siteTimezone}
          />
        ) : section === "movements" ? (
          <MovementRows
            items={movements.data?.items ?? []}
            siteTimezone={siteTimezone}
          />
        ) : section === "service-requests" ? (
          <ServiceRequestRows
            items={serviceRequests.data ?? []}
            domain={domain}
            siteTimezone={siteTimezone}
          />
        ) : section === "maintenance" ? (
          <MaintenanceRows
            items={maintenance.data ?? []}
            siteTimezone={siteTimezone}
          />
        ) : (
          <DocumentRows
            items={documents.data?.items ?? []}
            siteTimezone={siteTimezone}
          />
        )}
      </div>
    </section>
  );
}
