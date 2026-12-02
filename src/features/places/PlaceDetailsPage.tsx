"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, UserPlus } from "lucide-react";
import { useConfirmAction } from "@/components/ui/useConfirmAction";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Avatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { useSiteAccess } from "@/features/context/use-site-access";
import { useAppStore } from "@/store/app-store";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import type { WorkspaceRelationship } from "@/types";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import { placeKinds, placesApi, placeRelationshipsApi } from "./api";
import { PlaceAssignmentModal } from "./PlaceAssignmentModal";
import { placeAssignmentCopyFor } from "./roles";

export function PlaceDetailsPage({ placeId }: { placeId: string }) {
  const { allowed, contextKey, workspace } = useSiteAccess();
  const site = useAppStore((state) => state.selectedSite);
  const useCase = workspace.data?.effective_use_case ?? null;
  const assignmentCopy = placeAssignmentCopyFor(useCase);
  const queryClient = useQueryClient();
  const router = useRouter();
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const [assignOpen, setAssignOpen] = useState(false);
  const canView = allowed(["places.show", "places.list"]);
  const canAssign = allowed(["place_relationships.create", "parties.create"]);
  const canDelete = allowed("places.update");
  const deletePlace = useMutation({
    mutationFn: () => placesApi.delete(placeId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["places"] });
      await queryClient.invalidateQueries({ queryKey: ["place"] });
      router.push("/admin/places");
    },
  });
  const place = useQuery({
    queryKey: ["place", contextKey, placeId],
    queryFn: () => placesApi.get(placeId),
    enabled: !!site && canView && !workspace.isPending && !workspace.isError,
    retry: false,
  });
  const currentPlace =
    place.data?.site_id === site?.id ? place.data : undefined;
  const relationships = useQuery({
    queryKey: ["place-relationships", contextKey, placeId],
    queryFn: () => placeRelationshipsApi.list({ place_id: placeId }),
    enabled: !!currentPlace && allowed("place_relationships.list"),
    retry: false,
  });
  const relationshipRows = (relationships.data?.items ?? []).map((row) => ({
    ...row,
    person_name: row.party.display_name,
    person_detail_href:
      useCase === "hospitality"
        ? `/admin/hospitality/guests/${encodeURIComponent(row.party.id)}`
        : useCase === "residential"
          ? `/admin/residential/occupancies/${encodeURIComponent(row.id)}`
          : "/admin/people",
  }));
  type PlaceRelationshipRow = (typeof relationshipRows)[number];
  const columns: Column<PlaceRelationshipRow>[] = [
    {
      key: "person_name",
      header: "Person",
      minWidth: 230,
      accessor: (row) => (
        <Link
          href={row.person_detail_href}
          className="flex items-center gap-3 hover:underline"
          aria-label={`Open ${row.person_name} details`}
        >
          <Avatar
            name={row.party.display_name}
            src={row.party.avatar_url}
            size="sm"
          />
          <span>{row.person_name}</span>
        </Link>
      ),
    },
    {
      key: "role",
      header: "Relationship",
      minWidth: 160,
      accessor: (row) => humanize(row.role),
    },
    {
      key: "status",
      header: "Status",
      minWidth: 120,
      accessor: (row) => (
        <StatusBadge tone={row.status === "active" ? "success" : "neutral"}>
          {humanize(row.status)}
        </StatusBadge>
      ),
    },
  ];
  if (workspace.isPending) return <p role="status">Loading workspace…</p>;
  if (workspace.isError)
    return (
      <InlineAlert
        tone="danger"
        title="Workspace unavailable"
        action={<Button onClick={() => workspace.refetch()}>Retry</Button>}
      >
        {parseApiError(workspace.error).message}
      </InlineAlert>
    );
  if (!site)
    return (
      <InlineAlert tone="warning" title="Choose a workspace">
        <Link href="/?lobby=1">Select a site to view its places.</Link>
      </InlineAlert>
    );
  if (!canView)
    return (
      <InlineAlert tone="warning" title="Place access required">
        You do not have permission to view this place.
      </InlineAlert>
    );
  if (place.isPending) return <p role="status">Loading place…</p>;
  if (place.isError)
    return (
      <InlineAlert
        tone="danger"
        title="Place unavailable"
        action={<Button onClick={() => place.refetch()}>Retry</Button>}
      >
        {parseApiError(place.error).message}
      </InlineAlert>
    );
  if (!currentPlace)
    return (
      <InlineAlert tone="warning" title="Place unavailable">
        This place does not belong to the selected workspace.
      </InlineAlert>
    );
  const ancestors = [...currentPlace.ancestors].reverse();
  return (
    <main className="space-y-5 pb-10">
      <PageHeader
        title={currentPlace.name}
        description={`${placeKinds[currentPlace.kind]} · ${site.name}`}
        breadcrumbs={
          <Breadcrumbs
            className="mb-4"
            items={[
              { label: "Overview", href: "/admin" },
              { label: "Places", href: "/admin/places" },
              ...ancestors.map((ancestor) => ({
                label: ancestor.name,
                href: `/admin/places/${ancestor.id}`,
              })),
              { label: currentPlace.name },
            ]}
          />
        }
        primaryAction={
          canAssign || canDelete ? (
            <div className="flex flex-wrap gap-2">
              {canAssign ? (
                <Button onClick={() => setAssignOpen(true)}>
                  <UserPlus className="h-4 w-4" aria-hidden />
                  {assignmentCopy.action}
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  variant="destructive-outlined"
                  disabled={deletePlace.isPending}
                  onClick={() =>
                    confirmAction({
                      title: `Delete ${currentPlace.name}?`,
                      description:
                        "The Place is soft-deleted for audit. It can only be deleted when no people, charges, documents, access hardware or other records reference it. Use archive for Places with operational history.",
                      confirmLabel: "Delete Place",
                      onConfirm: () => deletePlace.mutateAsync(),
                    })
                  }
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Delete Place
                </Button>
              ) : null}
            </div>
          ) : undefined
        }
        metadata={
          <StatusBadge tone={currentPlace.is_active ? "success" : "neutral"}>
            {currentPlace.is_active ? "Active" : "Archived"}
          </StatusBadge>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Place details</CardTitle>
          <CardDescription>Location and description</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[var(--vms-ink-muted)]">Within</dt>
              <dd className="mt-1 font-medium">
                {ancestors.length ? (
                  <Link
                    href={`/admin/places/${ancestors.at(-1)!.id}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {ancestors.map((ancestor) => ancestor.name).join(" / ")}
                  </Link>
                ) : (
                  site.name
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--vms-ink-muted)]">
                Structure / category
              </dt>
              <dd className="mt-1 font-medium">
                {placeKinds[currentPlace.kind]}
                {currentPlace.building_type
                  ? ` · ${humanize(currentPlace.building_type)}`
                  : ""}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--vms-ink-muted)]">Address</dt>
              <dd className="mt-1">
                {currentPlace.address || "No address recorded"}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--vms-ink-muted)]">Description</dt>
              <dd className="mt-1">
                {currentPlace.description || "No description recorded"}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Photos</CardTitle>
          <CardDescription>
            Images for {currentPlace.name}. The cover is used in directories and
            public listings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AttachmentManager
            entityType="place"
            entityId={currentPlace.id}
            category="gallery"
            variant="gallery"
            title="Place gallery"
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>People &amp; relationships</CardTitle>
          <CardDescription>
            People assigned to {currentPlace.name} and their relationship
            status.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {allowed("place_relationships.list") ? (
            <DataTable
              data={relationshipRows}
              columns={columns}
              tableLabel="Place relationships"
              searchPlaceholder="Search people or relationship status"
              availableFilters={[
                {
                  field: "status",
                  label: "Status",
                  type: "select",
                  options: [
                    ...new Set(relationshipRows.map((row) => row.status)),
                  ].map((value) => ({ value, label: humanize(value) })),
                },
              ]}
              pageSize={10}
              isLoading={relationships.isPending}
              errorMessage={
                relationships.isError
                  ? parseApiError(relationships.error).message
                  : null
              }
              onRetry={() => relationships.refetch()}
              emptyMessage={
                canAssign
                  ? `No people are assigned to ${currentPlace.name} yet. Use ${assignmentCopy.action} above to create the first relationship.`
                  : `No people are assigned to ${currentPlace.name} yet. Ask a Site administrator to add a relationship.`
              }
              mobileSummary={(row) => (
                <Link
                  href={row.person_detail_href}
                  className="flex min-w-0 items-center justify-between gap-3 hover:underline"
                  aria-label={`Open ${row.person_name} details`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      name={row.party.display_name}
                      src={row.party.avatar_url}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--vms-ink)]">
                        {row.party.display_name}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                        {humanize(row.role)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    tone={row.status === "active" ? "success" : "neutral"}
                  >
                    {humanize(row.status)}
                  </StatusBadge>
                </Link>
              )}
            />
          ) : (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              Your role cannot list this place’s relationships.
            </p>
          )}
        </CardContent>
      </Card>
      {!!currentPlace.children?.length && (
        <Card>
          <CardHeader>
            <CardTitle>Places within {currentPlace.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-[var(--vms-line)]">
              {currentPlace.children.map((child) => (
                <li key={child.id}>
                  <Link
                    className="block py-3 text-sm font-semibold hover:underline"
                    href={`/admin/places/${child.id}`}
                  >
                    {child.name}
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      <PlaceAssignmentModal
        key={`${placeId}:${assignOpen}`}
        open={assignOpen}
        siteId={site.id}
        places={[currentPlace]}
        defaultPlaceId={placeId}
        closedPlaceName={currentPlace.name}
        useCase={useCase}
        contextKey={contextKey}
        onClose={() => setAssignOpen(false)}
        onSaved={() => {
          setAssignOpen(false);
          void queryClient.invalidateQueries({
            queryKey: ["place-relationships", contextKey, placeId],
          });
          void queryClient.invalidateQueries({
            queryKey: ["residential", contextKey],
          });
        }}
      />
      {confirmationDialog}
    </main>
  );
}
