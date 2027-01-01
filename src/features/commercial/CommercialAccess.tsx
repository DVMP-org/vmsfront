"use client";

import type { QueryContext } from "@/lib/query-keys";
import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  DoorOpen,
  KeyRound,
  Plus,
  ShieldCheck,
  UserRoundX,
} from "lucide-react";
import { toast } from "sonner";

import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type BulkAction,
  type Column,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { Modal } from "@/components/ui/Modal";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import {
  MetricStrip,
  type MetricDefinition,
} from "@/features/dashboard/MetricStrip";
import {
  formatDate,
  fromZonedDateEndInputValue,
  fromZonedDateInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { titleCase } from "@/lib/strings";
import { invitationRegisterApi } from "@/features/invitation-register/api";
import type { WorkspaceRelationship } from "@/types";
import { CommercialShell, useCommercialAccess } from "./CommercialShell";
import {
  commercialApi,
  descendantIds,
  flattenPlaces,
  isCommercialPlace,
} from "./api";
import { accessRoles } from "./contracts";
import { calendarDaysUntil } from "./lib";

type AccessRow = {
  relationship: WorkspaceRelationship;
  id: string;
  person: string;
  email: string;
  role: string;
  space_id: string;
  space: string;
  starts: string;
  ends: string;
  state: "current" | "expiring" | "expired" | "open_ended";
  status: string;
};

export default function CommercialAccess() {
  const {
    selectedSite,
    contextKey,
    profile,
    canManageAccess,
    canReadInvitations,
    siteTimezone,
  } = useCommercialAccess();
  const client = useQueryClient();
  const placeId = selectedSite?.id || "";
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const tree = useQuery({
    queryKey: ["commercial", contextKey, "tree"],
    queryFn: commercialApi.tree,
    enabled: !!placeId,
  });
  const relationships = useQuery({
    queryKey: ["commercial", contextKey, "relationships", placeId, "access"],
    queryFn: () => commercialApi.relationships(),
    enabled: !!placeId,
  });
  const invitations = useQuery({
    queryKey: ["commercial", contextKey, "ready-invitations"],
    queryFn: () =>
      invitationRegisterApi.list({
        status: "ready",
        page: 1,
        pageSize: 1,
      }),
    enabled: !!placeId && profile.isSuccess && canReadInvitations,
    retry: false,
  });
  const allPlaces = useMemo(
    () => (tree.data ? flattenPlaces(tree.data) : []),
    [tree.data],
  );
  const scopeIds = useMemo(
    () => (tree.data ? descendantIds(tree.data, placeId) : new Set<string>()),
    [placeId, tree.data],
  );
  const spaces = useMemo(
    () =>
      allPlaces
        .filter((place) => scopeIds.has(place.id) && isCommercialPlace(place))
        // Spaces first, buildings last: operational access is normally granted
        // to a space, and the picker defaults to the first option.
        .sort(
          (left, right) =>
            Number(left.kind === "building") -
            Number(right.kind === "building"),
        )
        .map((place) => ({
          ...place,
          name:
            place.kind === "building" ? `${place.name} · Building` : place.name,
        })),
    [allPlaces, scopeIds],
  );
  const rows = useMemo<AccessRow[]>(
    () =>
      (relationships.data?.items || [])
        .filter(
          (relationship) =>
            scopeIds.has(relationship.place.id) &&
            accessRoles.includes(relationship.role as never),
        )
        .map((relationship) => ({
          relationship,
          id: relationship.id,
          person: relationship.party.display_name,
          email: relationship.party.email || "",
          role: relationship.role,
          space_id: relationship.place.id,
          space: relationship.place.name,
          starts: relationship.effective_from || "",
          ends: relationship.effective_to || "",
          state: accessState(relationship.effective_to, siteTimezone),
          status: relationship.status,
        })),
    [relationships.data?.items, scopeIds, siteTimezone],
  );
  const update = useMutation({
    mutationFn: ({ ids, active }: { ids: string[]; active: boolean }) =>
      Promise.all(
        ids.map((id) =>
          commercialApi.updateRelationship(id, {
            status: active ? "active" : "ended",
            ...(active ? {} : { effective_to: new Date().toISOString() }),
          }),
        ),
      ),
    onSuccess: async (updated, variables) => {
      setSelected(new Set());
      await client.invalidateQueries({
        queryKey: ["commercial", contextKey],
      });
      toast.success(
        `${updated.length} access relationship${updated.length === 1 ? "" : "s"} ${
          variables.active ? "activated" : "ended"
        }.`,
      );
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
  const columns: Column<AccessRow>[] = [
    {
      key: "person",
      header: "Person",
      sortable: true,
      minWidth: 210,
      accessor: (row) => (
        <span>
          <strong className="block truncate">{row.person}</strong>
          <span className="text-xs text-[var(--vms-ink-muted)]">
            {row.email || "No contact email"}
          </span>
        </span>
      ),
    },
    {
      key: "space",
      header: "Commercial space",
      sortable: true,
      minWidth: 150,
      accessor: (row) => (
        <Link
          href={`/admin/places/${row.space_id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {row.space}
        </Link>
      ),
    },
    {
      key: "role",
      header: "Access role",
      sortable: true,
      minWidth: 118,
      accessor: (row) => (
        <StatusBadge tone="info">{titleCase(row.role)}</StatusBadge>
      ),
    },
    {
      key: "ends",
      header: "Access window",
      sortable: true,
      minWidth: 148,
      accessor: (row) =>
        row.ends
          ? `${formatDate(row.ends, siteTimezone)} · ${titleCase(row.state)}`
          : "Open ended",
    },
    {
      key: "status",
      header: "Relationship",
      sortable: true,
      minWidth: 120,
      accessor: (row) => (
        <StatusBadge tone={accessTone(row.status)}>
          {titleCase(row.status)}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      mobileHide: true,
      className: "w-32 text-right",
      minWidth: 112,
      accessor: (row) =>
        canManageAccess && ["active", "pending"].includes(row.status) ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => update.mutate({ ids: [row.id], active: false })}
          >
            End access
          </Button>
        ) : row.status === "ended" && canManageAccess ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => update.mutate({ ids: [row.id], active: true })}
          >
            Restore access
          </Button>
        ) : null,
    },
  ];
  const filters: FilterDefinition[] = [
    {
      field: "space_id",
      label: "Commercial space",
      type: "select",
      isSearchable: true,
      options: spaces.map((space) => ({
        value: space.id,
        label: space.name,
      })),
    },
    {
      field: "role",
      label: "Access role",
      type: "select",
      options: accessRoles.map((role) => ({
        value: role,
        label: titleCase(role),
      })),
    },
    {
      field: "state",
      label: "Access window",
      type: "select",
      options: ["current", "expiring", "expired", "open_ended"].map(
        (value) => ({ value, label: titleCase(value) }),
      ),
    },
    {
      field: "status",
      label: "Relationship",
      type: "select",
      options: ["active", "pending", "suspended", "ended"].map((value) => ({
        value,
        label: titleCase(value),
      })),
    },
  ];
  const bulkActions: BulkAction[] = canManageAccess
    ? [
        {
          label: "End access",
          icon: UserRoundX,
          variant: "destructive",
          requiresConfirmation: true,
          confirmationMessage:
            "End access for the selected employees? Their historical access record remains auditable.",
          onClick: (ids) => update.mutate({ ids, active: false }),
        },
      ]
    : [];
  const summaryState: MetricDefinition["state"] =
    (tree.isError && !tree.data) ||
    (relationships.isError && !relationships.data)
      ? "error"
      : tree.isPending || relationships.isPending
        ? "loading"
        : "ready";
  const summaryStale = tree.isError || relationships.isError;
  const invitationState: MetricDefinition["state"] =
    invitations.isError && !invitations.data
      ? "error"
      : invitations.isPending
        ? "loading"
        : "ready";

  return (
    <CommercialShell
      title="Employee access"
      description="Time-bounded operating access for employee parties, kept separate from business tenancy, contractor registration and visitor invitations."
      primaryAction={
        canManageAccess ? (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Assign access
          </Button>
        ) : undefined
      }
    >
      <MetricStrip
        label="Commercial employee access summary"
        metrics={[
          {
            icon: KeyRound,
            label: "Access relationships",
            value: rows.length,
            detail: summaryStale
              ? "Last loaded; refresh failed"
              : "Employee parties with operating access",
            state: summaryState,
          },
          {
            icon: ShieldCheck,
            label: "Active",
            value: rows.filter((row) => row.status === "active").length,
            detail: summaryStale
              ? "Last loaded; refresh failed"
              : "Currently valid operating access",
            state: summaryState,
          },
          ...(canReadInvitations
            ? [
                {
                  icon: DoorOpen,
                  label: "Ready invitations",
                  value: invitations.data?.total ?? 0,
                  detail:
                    invitations.isError && invitations.data
                      ? "Last loaded; refresh failed"
                      : "Invitations ready for checkpoint entry",
                  state: invitationState,
                },
              ]
            : []),
        ]}
      />
      {canReadInvitations && invitations.isError ? (
        <InlineAlert
          tone="warning"
          title="Ready invitation count could not be loaded"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => invitations.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(invitations.error).message}
        </InlineAlert>
      ) : null}
      <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4">
        <div className="mb-3 flex flex-col gap-3 border-b border-[var(--vms-line)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold">Operational access</h2>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Employee access uses Party-to-Place relationships and the same
              access-control policy as shared checkpoints. Contractors are
              registered separately against the Site.
            </p>
          </div>
          {canReadInvitations ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/invitations?status=ready">
                <DoorOpen className="h-4 w-4" aria-hidden="true" />
                Invitation register
              </Link>
            </Button>
          ) : null}
        </div>
        <DataTable
          data={rows}
          columns={columns}
          availableFilters={filters}
          searchPlaceholder="Search people, roles or spaces"
          selectable={canManageAccess}
          selectedRows={selected}
          onSelectionChange={setSelected}
          bulkActions={bulkActions}
          isLoading={tree.isPending || relationships.isPending}
          errorMessage={
            tree.isError || relationships.isError
              ? parseApiError(tree.error || relationships.error).message
              : null
          }
          isStale={
            (tree.isError || relationships.isError) &&
            (Boolean(tree.data) || Boolean(relationships.data))
          }
          onRetry={() => {
            void tree.refetch();
            void relationships.refetch();
          }}
          emptyMessage="No employee access relationships match this Site."
          tableLabel="Commercial employee access"
          mobileSummary={(row) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <strong>{row.person}</strong>
                  <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    {row.space} · {titleCase(row.role)}
                  </p>
                </div>
                <StatusBadge tone={accessTone(row.status)}>
                  {titleCase(row.status)}
                </StatusBadge>
              </div>
              <p className="text-xs text-[var(--vms-ink-muted)]">
                {row.ends
                  ? `Access ends ${formatDate(row.ends, siteTimezone)}`
                  : "Open-ended access relationship"}
              </p>
              {canManageAccess && ["active", "pending"].includes(row.status) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    update.mutate({ ids: [row.id], active: false })
                  }
                >
                  End access
                </Button>
              ) : null}
            </div>
          )}
        />
      </section>
      <AssignAccessModal
        key={`${createOpen}:${spaces[0]?.id || "none"}:${siteTimezone || "local"}`}
        open={createOpen}
        spaces={spaces}
        contextKey={contextKey}
        timeZone={
          siteTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone
        }
        onClose={() => setCreateOpen(false)}
        onSaved={async () => {
          setCreateOpen(false);
          await client.invalidateQueries({
            queryKey: ["commercial", contextKey],
          });
        }}
      />
    </CommercialShell>
  );
}

function AssignAccessModal({
  open,
  spaces,
  contextKey,
  timeZone,
  onClose,
  onSaved,
}: {
  open: boolean;
  spaces: Array<{ id: string; name: string }>;
  contextKey: QueryContext;
  timeZone: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [spaceId, setSpaceId] = useState(spaces[0]?.id || "");
  const [person, setPerson] = useState<FacetItem | null>(null);
  const [role, setRole] = useState<string>("employee");
  const [starts, setStarts] = useState(() =>
    toZonedDateTimeInputValue(new Date(), timeZone).slice(0, 10),
  );
  const [ends, setEnds] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const clearErrors = (...fields: string[]) => {
    setErrors((current) => {
      const next = { ...current };
      delete next.form;
      fields.forEach((field) => delete next[field]);
      return next;
    });
  };
  const fieldErrors = Object.fromEntries(
    Object.entries(errors).filter(([field]) => field !== "form"),
  );
  const save = useMutation({
    mutationFn: () =>
      commercialApi.createRelationship({
        party_id: person!.value,
        place_id: spaceId,
        role,
        status: "active",
        effective_from: starts
          ? fromZonedDateInputValue(starts, timeZone).toISOString()
          : null,
        effective_to: ends
          ? fromZonedDateEndInputValue(ends, timeZone).toISOString()
          : null,
      }),
    onSuccess: async () => {
      toast.success("Commercial access assigned.");
      await onSaved();
    },
    onError: (error) => {
      const parsed = parseApiError(error);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        place_id: "access-space",
        party_id: "access-person",
        role: "access-role",
        effective_from: "access-start",
        effective_to: "access-end",
      });
      setErrors({
        ...mapped.errors,
        ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? { form: parsed.message }
          : {}),
      });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!spaceId) next["access-space"] = "Choose a commercial space.";
    if (!person) next["access-person"] = "Choose the person receiving access.";
    if (ends && starts && new Date(ends) <= new Date(starts)) {
      next["access-end"] = "Access end must follow the start date.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate();
  }

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Assign commercial access"
      description="Create a time-bounded employee relationship for a commercial space."
      size="md"
    >
      <form className="space-y-4" onSubmit={submit} noValidate>
        <FormErrorSummary errors={fieldErrors} />
        {errors.form ? (
          <InlineAlert tone="danger" title="Could not assign access">
            {errors.form}
          </InlineAlert>
        ) : null}
        <Field
          id="access-space"
          label="Commercial space"
          required
          error={errors["access-space"]}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={spaceId}
              onChange={(event) => {
                setSpaceId(event.target.value);
                clearErrors("access-space");
              }}
            >
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <FacetPicker
          facet="parties"
          label="Person"
          value={person}
          contextKey={contextKey}
          id="access-person"
          onChange={(value) => {
            setPerson(value);
            clearErrors("access-person");
          }}
          error={errors["access-person"]}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="access-role" label="Role" error={errors["access-role"]}>
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={role}
                onChange={(event) => {
                  setRole(event.target.value);
                  clearErrors("access-role");
                }}
              >
                {accessRoles.map((option) => (
                  <option key={option} value={option}>
                    {titleCase(option)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field id="access-start" label="Start" error={errors["access-start"]}>
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={starts}
                onChange={(event) => {
                  setStarts(event.target.value);
                  clearErrors("access-start", "access-end");
                }}
              />
            )}
          </Field>
          <Field id="access-end" label="End" error={errors["access-end"]}>
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={ends}
                min={starts}
                onChange={(event) => {
                  setEnds(event.target.value);
                  clearErrors("access-end");
                }}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={save.isPending}>
            Assign access
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function accessState(
  value: string | null,
  timeZone?: string | null,
): AccessRow["state"] {
  if (!value) return "open_ended";
  const days = calendarDaysUntil(value, new Date(), timeZone);
  if (days === null) return "open_ended";
  return days < 0 ? "expired" : days <= 30 ? "expiring" : "current";
}

function accessTone(status: string): StatusTone {
  return status === "active"
    ? "success"
    : status === "pending"
      ? "warning"
      : status === "suspended"
        ? "danger"
        : "neutral";
}
